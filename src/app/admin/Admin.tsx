"use client";
import Link from "next/link";
import Image from "next/image";
import { useState, useEffect } from "react";
import "./admin.css";
import { money } from "@/lib/rates";
type Account = {
  id: string;
  email: string;
  plan: string;
  credits: number;
  suspended: boolean;
  verified_at: string | null;
  movies: number;
  paid: number;
  created_at: string;
};
type Config = { registrations: boolean; notice: string; revision: number };
type Change = {
  id: string;
  email: string;
  actor: string;
  created_at: string;
  reason: string;
  changes: {
    before: Record<string, string | boolean | number>;
    after: Record<string, string | boolean | number>;
  };
};
type Data = {
  origin: string;
  providers: { google: boolean; apple: boolean };
  me: string;
  users: Account[];
  more: boolean;
  settings: Config;
  totals: {
    users: number;
    verified: number;
    suspended: number;
    revenue: number;
  };
  log: Change[];
};
const date = (s: string) =>
  new Date(s).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
export default function Admin() {
  const [tab, choose] = useState("Accounts"),
    [data, show] = useState<Data>(),
    [edit, select] = useState<Account>(),
    [page, go] = useState(0),
    [query, search] = useState(""),
    [filter, setFilter] = useState(""),
    [version, refresh] = useState(0),
    [busy, lock] = useState(false),
    [note, say] = useState(""),
    [expired, expire] = useState(false);
  useEffect(() => {
    const c = new AbortController();
    const t = setTimeout(async () => {
      try {
        const r = await fetch(
          "/api/admin?" +
            new URLSearchParams({ page: String(page), q: query, filter }),
          { cache: "no-store", signal: c.signal },
        );
        if (r.status === 403) {
          expire(true);
          return;
        }
        if (!r.ok) throw Error();
        show(await r.json());
      } catch {
        if (!c.signal.aborted)
          say("Could not load the console. Refresh to try again.");
      }
    }, 180);
    return () => {
      clearTimeout(t);
      c.abort();
    };
  }, [query, page, filter, version]);
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!data || busy) return;
    const fields = new FormData(e.currentTarget);
    const delta = Math.round(Number(fields.get("delta")) * 20);
    const action = edit
      ? {
          action: "account",
          id: edit.id,
          plan: fields.get("plan"),
          suspended: fields.has("suspended"),
          delta,
          previous: {
            credits: edit.credits,
            plan: edit.plan,
            suspended: edit.suspended,
          },
        }
      : {
          action: "settings",
          revision: data.settings.revision,
          registrations: fields.has("registrations"),
          notice: fields.get("notice"),
        };
    if (
      !confirm(
        edit
          ? "Save changes to " +
              edit.email +
              "? Balance after change: " +
              money(edit.credits + delta) +
              "."
          : "Publish these settings to the studio?",
      )
    )
      return;
    lock(true);
    say("");
    try {
      const r = await fetch("/api/admin", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Studio-Action": "owner",
        },
        body: JSON.stringify({ ...action, reason: fields.get("reason") }),
      });
      if (r.status === 403) {
        expire(true);
        return;
      }
      const d = await r.json();
      if (!r.ok) {
        say(d.error);
        return;
      }
      select(undefined);
      say("Changes saved and recorded.");
      show(undefined);
      refresh((v) => v + 1);
    } catch {
      say("Check recent activity before retrying.");
    } finally {
      lock(false);
    }
  }
  if (expired)
    return (
      <main className="owner26">
        <h1>Owner session expired</h1>
        <a href="/admin">Verify again →</a>
      </main>
    );
  const footer = (
    <>
      <label>
        Reason for change
        <input
          name="reason"
          placeholder="Internal record only"
          required
          maxLength={250}
        />
      </label>
      <button className="lime" disabled={busy}>
        {busy ? "Saving…" : "Save changes"}
      </button>
    </>
  );
  return (
    <main className="owner26">
      <header>
        <Link href="/">
          <Image
            width={138}
            height={46}
            style={{ height: "auto" }}
            src="/logo.svg"
            alt="7Stories"
          />
        </Link>
        <a href="/dashboard">Back to studio ↗</a>
        <button
          onClick={async () => {
            await fetch("/api/auth/logout", { method: "POST" });
            location.replace("/login");
          }}
        >
          Sign out
        </button>
      </header>
      <small>7STORIES &nbsp; / &nbsp; ADMINISTRATION</small>
      <h1>Owner console</h1>
      {data && (
        <div className="stats26">
          {[
            ["Accounts", data.totals.users],
            ["Email verified", data.totals.verified],
            ["Suspended", data.totals.suspended],
            [
              "Paid orders · USD",
              "$" + data.totals.revenue.toLocaleString("en-US"),
            ],
          ].map(([k, v]) => (
            <article key={k}>
              {k}
              <strong>{v}</strong>
            </article>
          ))}
        </div>
      )}
      <nav>
        {["Accounts", "Settings", "Activity"].map((t) => (
          <button
            aria-pressed={tab === t}
            key={t}
            onClick={() => {
              choose(t);
              select(undefined);
              say("");
            }}
          >
            {t}
          </button>
        ))}
        <button
          onClick={() => {
            select(undefined);
            refresh((v) => v + 1);
            say("");
          }}
        >
          Refresh
        </button>
        <a href="/admin/films">HappyWan films →</a>
      </nav>
      {note && <p role="status">{note}</p>}
      {!data ? (
        <p>Loading studio…</p>
      ) : tab === "Accounts" ? (
        edit ? (
          <form key={edit.id} onSubmit={save}>
            <button type="button" onClick={() => select(undefined)}>
              ← All accounts
            </button>
            <h2>{edit.email}</h2>
            <p>
              {edit.verified_at ? "Verified" : "Awaiting verification"} · Joined{" "}
              {date(edit.created_at)} · {edit.movies} movies · ${edit.paid} paid
            </p>
            <label>
              Account plan
              <select name="plan" defaultValue={edit.plan}>
                <option value="free">Free</option>
                <option value="pro">Pro</option>
                <option value="studio">Studio</option>
              </select>
            </label>
            <p>
              Plan changes update the account label. Balance adjustments are separate.
              No Stripe charges or renewals.
            </p>
            <label>
              Adjust balance in US dollars · {money(edit.credits)} available
              <input
                type="number"
                name="delta"
                step="0.05"
                min={Math.max(-5000, -Math.floor(edit.credits) / 20)}
                max={5000}
                defaultValue="0"
                required
              />
            </label>
            <p>
              Enter a positive amount to add funds or a negative amount to
              deduct them.
            </p>
            <div className="toolbar26">
              {[2.5, 50, 250].map((amount) => (
                <button
                  type="button"
                  key={amount}
                  onClick={(e) => {
                    const field =
                      e.currentTarget.form?.elements.namedItem("delta");
                    if (field instanceof HTMLInputElement)
                      field.value = String(amount);
                  }}
                >
                  +${amount.toFixed(2)}
                </button>
              ))}
            </div>
            {edit.id !== data.me && (
              <label>
                <input
                  type="checkbox"
                  name="suspended"
                  defaultChecked={edit.suspended}
                />{" "}
                Suspend access, including existing sessions
              </label>
            )}
            {footer}
          </form>
        ) : (
          <>
            <div className="toolbar26">
              <input
                type="search"
                aria-label="Search accounts"
                placeholder="Search by email or user ID"
                value={query}
                onChange={(e) => {
                  go(0);
                  search(e.target.value);
                }}
              />
              <select
                aria-label="Filter accounts"
                value={filter}
                onChange={(e) => {
                  go(0);
                  setFilter(e.target.value);
                }}
              >
                <option value="">All accounts</option>
                {[
                  "free",
                  "pro",
                  "studio",
                  "verified",
                  "pending",
                  "suspended",
                ].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <section>
              {data.users.map((u) => (
                <button
                  key={u.id}
                  className="person26"
                  onClick={() => {
                    select(u);
                    say("");
                  }}
                >
                  <span>
                    <b>{u.email}</b>
                    <small>
                      Joined {date(u.created_at)}
                      {u.id === data.me ? " · Owner" : ""}
                    </small>
                  </span>
                  <span>
                    {u.suspended
                      ? "Suspended"
                      : u.verified_at
                        ? "Verified"
                        : "Pending"}
                  </span>
                  <span>{u.plan}</span>
                  <span>{money(u.credits)}</span>
                  <span>Manage →</span>
                </button>
              ))}
              {!data.users.length && <p>No accounts match your search.</p>}
            </section>
            <nav>
              <button disabled={page === 0} onClick={() => go(page - 1)}>
                Previous
              </button>{" "}
              Page {page + 1}{" "}
              <button disabled={!data.more} onClick={() => go(page + 1)}>
                Next
              </button>
            </nav>
          </>
        )
      ) : tab === "Settings" ? (
        <form key={data.settings.revision} onSubmit={save}>
          <h2>Sign-in providers</h2>
          {(["google", "apple"] as const).map((provider) => (
            <article key={provider}>
              <b>
                {provider === "google" ? "Google" : "Apple"} ·{" "}
                {data.providers[provider]
                  ? "Credentials configured"
                  : "Setup required"}
              </b>
              <p>Return URL</p>
              <code className="text-xs select-all">
                {data.origin}/api/auth/{provider}/callback
              </code>
              <p>
                {provider === "google"
                  ? "Create a Web application client in Google Auth Platform. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET."
                  : "Link a Services ID to a primary App ID. Set APPLE_CLIENT_ID, APPLE_TEAM_ID, APPLE_KEY_ID and APPLE_PRIVATE_KEY. Register the email sender for Apple Private Relay."}
              </p>
              <a
                target="_blank"
                rel="noreferrer"
                href={
                  provider === "google"
                    ? "https://console.cloud.google.com/auth/clients"
                    : "https://developer.apple.com/account/resources/identifiers/list"
                }
              >
                Open provider settings ↗
              </a>
            </article>
          ))}
          <p>
            Store credentials in Railway production variables for the 7stories
            service. Each button appears after deployment. Test a login to
            confirm provider approval.
          </p>
          <h2>Studio settings</h2>
          <label>
            <input
              type="checkbox"
              name="registrations"
              defaultChecked={data.settings.registrations}
            />{" "}
            Allow new signups
          </label>
          <p>
            Existing customers can still sign in while registration is paused.
            Verification stays required.
          </p>
          <label>
            Dashboard announcement
            <textarea
              rows={3}
              maxLength={220}
              name="notice"
              placeholder="Leave blank to hide the announcement"
              defaultValue={data.settings.notice}
            />
          </label>
          {footer}
        </form>
      ) : (
        <section>
          <h2>Latest 50 changes</h2>
          {!data.log.length && (
            <p>Account and studio changes will appear here.</p>
          )}
          {data.log.map((l) => (
            <article key={l.id}>
              <b>{l.email || "Studio settings"}</b>
              <p>
                {Object.entries(l.changes.after)
                  .filter(([k, v]) => l.changes.before[k] !== v)
                  .map(
                    ([k, v]) =>
                      k +
                      " · " +
                      (String(l.changes.before[k]) || "Empty") +
                      " → " +
                      (String(v) || "Empty"),
                  )
                  .join(" / ") || "No values changed"}
              </p>
              <p>{l.reason}</p>
              <small>
                {l.actor} · {new Date(l.created_at).toLocaleString()}
              </small>
            </article>
          ))}
        </section>
      )}
    </main>
  );
}
