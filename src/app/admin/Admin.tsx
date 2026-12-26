"use client";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import "./admin-pro.css";
import { money, usd } from "@/lib/rates";

// ---------- types ----------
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
  last_active: string;
};
type Movie = {
  id: string;
  cost: number | null;
  held?: number;
  created_at: string;
  email?: string;
  user_id?: string;
  title: string | null;
  seconds: number | null;
  resolution: string | null;
  model?: string | null;
  previous?: string | null;
  provider_usd?: number;
};
type Order = {
  id: string;
  package_key: string;
  credits?: number;
  amount: number;
  status: string;
  created_at: string;
  email?: string;
  user_id?: string;
  checkout_id?: string | null;
};
type Change = {
  id: string;
  created_at: string;
  reason: string;
  actor: string;
  email?: string;
  target?: string | null;
  changes: {
    before: Record<string, unknown>;
    after: Record<string, unknown>;
    note?: boolean;
    delta?: number;
  };
};
type Overview = {
  totals: Record<string, number>;
  funnel: [string, number][];
  daily: { day: string; signups: number; movies: number; revenue: number }[];
  recentUsers: { id: string; email: string; created_at: string }[];
  recentOrders: Order[];
  recentMovies: Movie[];
  stuck: { id: string; created_at: string; email: string; user_id: string; held: number }[];
};
type Detail = {
  me: string;
  user: Account & {
    failed: number;
    rendering: number;
    charged_cents: number;
    social: boolean;
  };
  movies: Movie[];
  orders: Order[];
  log: Change[];
};
type Config = {
  providers: { google: boolean; apple: boolean };
  origin: string;
  settings: { registrations: boolean; notice: string; revision: number };
};

// ---------- helpers ----------
const dollars = (n: number) =>
  "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const day = (s: string) =>
  new Date(s).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const when = (s: string) =>
  new Date(s).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
function ago(s: string) {
  const m = Math.round((Date.now() - new Date(s).getTime()) / 60000);
  if (m < 60) return Math.max(1, m) + "m ago";
  if (m < 1440) return Math.round(m / 60) + "h ago";
  return Math.round(m / 1440) + "d ago";
}
const movieState = (m: Movie) =>
  m.cost == null ? "Rendering" : m.cost > 0 ? "Done" : "Failed";
const packName: Record<string, string> = {
  pack_small: "Starter",
  pack_medium: "Creator",
  pack_large: "Studio",
  pack_producer: "Producer",
  pack_director: "Director",
  movie: "Movie checkout",
};
const TABS = ["Overview", "Users", "Movies", "Orders", "Activity", "Settings"] as const;
type Tab = (typeof TABS)[number];

class Expired extends Error {}
async function get<T>(params: Record<string, string>, signal?: AbortSignal): Promise<T> {
  const r = await fetch("/api/admin?" + new URLSearchParams(params), { cache: "no-store", signal });
  if (r.status === 403) throw new Expired();
  const d = await r.json();
  if (!r.ok) throw Error(d.error || "Could not load.");
  return d;
}
async function act(body: Record<string, unknown>) {
  const r = await fetch("/api/admin", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Studio-Action": "owner" },
    body: JSON.stringify(body),
  });
  if (r.status === 403) throw new Expired();
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Error(d.error || "Unable to save.");
}

// Loads one view and reloads when its parameters change.
function useView<T>(params: Record<string, string> | null, version: number, onExpired: () => void) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  const key = JSON.stringify(params);
  useEffect(() => {
    if (!params) return;
    const c = new AbortController();
    const t = setTimeout(() => {
      get<T>(params, c.signal)
        .then((d) => {
          setData(d);
          setError("");
        })
        .catch((e) => {
          if (e instanceof Expired) onExpired();
          else if (!c.signal.aborted) setError((e as Error).message);
        });
    }, 200);
    return () => {
      clearTimeout(t);
      c.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version]);
  return { data, error };
}

// ---------- small components ----------
function Badge({ tone, children }: { tone: string; children: React.ReactNode }) {
  return <span className={"admBadge " + tone}>{children}</span>;
}
function status(u: Account) {
  return u.suspended ? (
    <Badge tone="red">Suspended</Badge>
  ) : u.verified_at ? (
    <Badge tone="green">Verified</Badge>
  ) : (
    <Badge tone="amber">Pending</Badge>
  );
}
function MovieBadge({ m }: { m: Movie }) {
  const s = movieState(m);
  return <Badge tone={s === "Done" ? "green" : s === "Failed" ? "red" : "blue"}>{s}</Badge>;
}
function Kpi({ label, value, sub, tone }: { label: string; value: string | number; sub?: string; tone?: string }) {
  return (
    <article className={"admKpi " + (tone || "")}>
      <span>{label}</span>
      <strong>{value}</strong>
      {sub && <small>{sub}</small>}
    </article>
  );
}
function Pager({ page, more, go }: { page: number; more: boolean; go: (n: number) => void }) {
  return (
    <div className="admPager">
      <button disabled={page === 0} onClick={() => go(page - 1)}>← Previous</button>
      <span>Page {page + 1}</span>
      <button disabled={!more} onClick={() => go(page + 1)}>Next →</button>
    </div>
  );
}
function Chart({ daily }: { daily: Overview["daily"] }) {
  const [metric, setMetric] = useState<"signups" | "movies" | "revenue">("signups");
  const values = daily.map((d) => d[metric]);
  const max = Math.max(1, ...values);
  const total = values.reduce((a, b) => a + b, 0);
  return (
    <section className="admCard admChart">
      <header>
        <h3>Last 30 days</h3>
        <div className="admSeg">
          {(["signups", "movies", "revenue"] as const).map((k) => (
            <button key={k} aria-pressed={metric === k} onClick={() => setMetric(k)}>
              {k === "signups" ? "Sign-ups" : k === "movies" ? "Movies" : "Revenue"}
            </button>
          ))}
        </div>
      </header>
      <p className="admMuted">
        {metric === "revenue" ? dollars(total) : total} in 30 days
      </p>
      <div className="admBars" role="img" aria-label={metric + " per day for the last 30 days"}>
        {daily.map((d) => (
          <div key={d.day} title={d.day + ": " + (metric === "revenue" ? dollars(d[metric]) : d[metric])}>
            <i style={{ height: (d[metric] / max) * 100 + "%" }} />
          </div>
        ))}
      </div>
      <div className="admAxis">
        <span>{day(daily[0].day)}</span>
        <span>Today</span>
      </div>
    </section>
  );
}

// ---------- views ----------
function OverviewView({ data, open }: { data: Overview; open: (id: string) => void }) {
  const t = data.totals;
  const margin = t.charged_cents / 100 - t.provider_usd;
  const top = Math.max(1, data.funnel[0][1]);
  return (
    <>
      <div className="admKpis">
        <Kpi label="Revenue · all time" value={dollars(t.revenue)} sub={dollars(t.revenue30) + " last 30 days · " + dollars(t.revenue7) + " last 7"} tone="gold" />
        <Kpi label="Paying customers" value={t.paying} sub={(t.users ? Math.round((t.paying / t.users) * 100) : 0) + "% of accounts"} />
        <Kpi label="Accounts" value={t.users} sub={"+" + t.new7 + " this week · +" + t.new30 + " this month"} />
        <Kpi label="Movies made" value={t.movies} sub={t.movies7 + " this week"} />
        <Kpi label="Movie charges" value={usd(t.charged_cents)} sub={"HappyWan cost ≈ " + dollars(t.provider_usd)} />
        <Kpi label="Gross margin on movies" value={dollars(margin)} sub={t.charged_cents ? Math.round((margin / (t.charged_cents / 100)) * 100) + "% of charges" : "No charges yet"} tone={margin >= 0 ? "" : "red"} />
        <Kpi label="Customer balances" value={dollars(t.balances_usd)} sub="Unspent credit you owe in movies" />
        <Kpi label="Needs attention" value={t.failed7 + data.stuck.length + t.open_orders} sub={t.failed7 + " failed this week · " + data.stuck.length + " stuck · " + t.open_orders + " unpaid orders"} tone={t.failed7 + data.stuck.length ? "red" : ""} />
      </div>
      <div className="admGrid2">
        <Chart daily={data.daily} />
        <section className="admCard">
          <h3>Customer funnel</h3>
          <div className="admFunnel">
            {data.funnel.map(([label, n], i) => (
              <div key={label}>
                <span>{label}</span>
                <div><i style={{ width: (n / top) * 100 + "%" }} /></div>
                <b>
                  {n}
                  {i > 0 && <small> · {Math.round((n / top) * 100)}%</small>}
                </b>
              </div>
            ))}
          </div>
          <p className="admMuted">Share of all accounts at each step.</p>
        </section>
      </div>
      {data.stuck.length > 0 && (
        <section className="admCard admAlert">
          <h3>Movies stuck rendering for over an hour</h3>
          <p className="admMuted">The movie worker settles these automatically. If they stay here, check HappyWan and the Railway logs.</p>
          <table className="admTable">
            <tbody>
              {data.stuck.map((s) => (
                <tr key={s.id} onClick={() => open(s.user_id)}>
                  <td>{s.email}</td>
                  <td>{ago(s.created_at)}</td>
                  <td>{usd(s.held)} held</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      <div className="admGrid3">
        <section className="admCard">
          <h3>New accounts</h3>
          <ul className="admList">
            {data.recentUsers.map((u) => (
              <li key={u.id} onClick={() => open(u.id)}>
                <b>{u.email}</b>
                <span>{ago(u.created_at)}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="admCard">
          <h3>Latest orders</h3>
          <ul className="admList">
            {data.recentOrders.map((o) => (
              <li key={o.id} onClick={() => o.user_id && open(o.user_id)}>
                <b>{o.email}</b>
                <span>
                  {dollars(o.amount)} {o.status !== "paid" && <Badge tone="amber">{o.status}</Badge>}
                </span>
              </li>
            ))}
            {!data.recentOrders.length && <li>No orders yet.</li>}
          </ul>
        </section>
        <section className="admCard">
          <h3>Latest movies</h3>
          <ul className="admList">
            {data.recentMovies.map((m) => (
              <li key={m.id} onClick={() => m.user_id && open(m.user_id)}>
                <b>{m.title || "Untitled"}</b>
                <span><MovieBadge m={m} /></span>
              </li>
            ))}
            {!data.recentMovies.length && <li>No movies yet.</li>}
          </ul>
        </section>
      </div>
    </>
  );
}

function Toolbar({ children, exportHref }: { children: React.ReactNode; exportHref?: string }) {
  return (
    <div className="admToolbar">
      {children}
      {exportHref && (
        <a className="admButton" href={exportHref} download>
          Export CSV
        </a>
      )}
    </div>
  );
}

function UsersView({ version, expired, open }: { version: number; expired: () => void; open: (id: string) => void }) {
  const [q, setQ] = useState(""),
    [filter, setFilter] = useState(""),
    [sort, setSort] = useState("joined"),
    [page, go] = useState(0);
  const params = { view: "users", q, filter, sort, page: String(page) };
  const { data, error } = useView<{ users: Account[]; more: boolean; total: number }>(params, version, expired);
  return (
    <>
      <Toolbar exportHref={"/api/admin?" + new URLSearchParams({ ...params, view: "export", what: "users" })}>
        <input type="search" placeholder="Search email or user ID" value={q} onChange={(e) => { go(0); setQ(e.target.value); }} aria-label="Search accounts" />
        <select value={filter} onChange={(e) => { go(0); setFilter(e.target.value); }} aria-label="Filter accounts">
          <option value="">All accounts</option>
          <option value="paying">Paying customers</option>
          <option value="nomovie">No movie yet</option>
          <option value="active7">Active this week</option>
          <option value="verified">Verified</option>
          <option value="pending">Awaiting verification</option>
          <option value="suspended">Suspended</option>
          <option value="free">Plan · Free</option>
          <option value="pro">Plan · Pro</option>
          <option value="studio">Plan · Studio</option>
        </select>
        <select value={sort} onChange={(e) => { go(0); setSort(e.target.value); }} aria-label="Sort accounts">
          <option value="joined">Newest first</option>
          <option value="active">Recently active</option>
          <option value="paid">Most paid</option>
          <option value="movies">Most movies</option>
          <option value="balance">Highest balance</option>
          <option value="email">Email A–Z</option>
        </select>
      </Toolbar>
      {error && <p className="admError">{error}</p>}
      {!data ? (
        <p className="admMuted">Loading accounts…</p>
      ) : (
        <>
          <p className="admMuted">{data.total} accounts</p>
          <div className="admScroll">
            <table className="admTable">
              <thead>
                <tr><th>Account</th><th>Status</th><th>Plan</th><th>Balance</th><th>Movies</th><th>Paid</th><th>Last active</th><th>Joined</th></tr>
              </thead>
              <tbody>
                {data.users.map((u) => (
                  <tr key={u.id} onClick={() => open(u.id)} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && open(u.id)}>
                    <td><b>{u.email}</b></td>
                    <td>{status(u)}</td>
                    <td className="cap">{u.plan}</td>
                    <td>{money(u.credits)}</td>
                    <td>{u.movies}</td>
                    <td>{u.paid ? dollars(u.paid) : "—"}</td>
                    <td>{ago(u.last_active)}</td>
                    <td>{day(u.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!data.users.length && <p className="admMuted">No accounts match.</p>}
          </div>
          <Pager page={page} more={data.more} go={go} />
        </>
      )}
    </>
  );
}

function UserView({ id, version, expired, back, saved }: { id: string; version: number; expired: () => void; back: () => void; saved: (msg: string) => void }) {
  const { data, error } = useView<Detail>({ view: "user", id }, version, expired);
  const [busy, setBusy] = useState(false);
  const [note, say] = useState("");
  async function run(body: Record<string, unknown>, question: string, done: string) {
    if (!confirm(question)) return;
    setBusy(true);
    say("");
    try {
      await act(body);
      saved(done);
    } catch (e) {
      if (e instanceof Expired) expired();
      else say((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (error) return <p className="admError">{error}</p>;
  if (!data) return <p className="admMuted">Loading account…</p>;
  const u = data.user;
  return (
    <>
      <button className="admBack" onClick={back}>← All users</button>
      <section className="admCard admProfile">
        <div>
          <h2>{u.email}</h2>
          <p className="admMuted">
            Joined {day(u.created_at)} · Last active {ago(u.last_active)} · {u.social ? "Google/Apple sign-in" : "Email sign-in"}
            {u.id === data.me && " · You"}
          </p>
          <div className="admBadges">
            {status(u)}
            <Badge tone="gray">{u.plan}</Badge>
            {u.paid > 0 && <Badge tone="gold">Customer</Badge>}
          </div>
        </div>
        <div className="admActions">
          <a className="admButton" href={"mailto:" + u.email}>Email</a>
          <button className="admButton" onClick={() => navigator.clipboard?.writeText(u.id).then(() => say("User ID copied."))}>Copy ID</button>
        </div>
      </section>
      <div className="admKpis">
        <Kpi label="Balance" value={money(u.credits)} />
        <Kpi label="Paid" value={dollars(u.paid)} tone={u.paid ? "gold" : ""} />
        <Kpi label="Movies" value={u.movies} sub={u.failed + " failed · " + u.rendering + " rendering"} />
        <Kpi label="Spent on movies" value={usd(u.charged_cents)} />
      </div>
      {note && <p className="admStatus" role="status">{note}</p>}
      <div className="admGrid2">
        <form
          className="admCard"
          key={u.credits + u.plan + String(u.suspended)}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const delta = Math.round(Number(f.get("delta")) * 20);
            run(
              {
                action: "account",
                id: u.id,
                plan: f.get("plan"),
                suspended: f.has("suspended"),
                delta,
                previous: { credits: u.credits, plan: u.plan, suspended: u.suspended },
                reason: f.get("reason"),
              },
              "Save changes to " + u.email + "? Balance after change: " + money(u.credits + delta) + ".",
              "Account updated and recorded.",
            );
          }}
        >
          <h3>Manage account</h3>
          <label>
            Add or remove balance (US dollars)
            <input type="number" name="delta" step="0.05" min={Math.max(-5000, -Math.floor(u.credits) / 20)} max={5000} defaultValue="0" required />
          </label>
          <div className="admChips">
            {[1, 5, 25, 100].map((n) => (
              <button
                type="button"
                key={n}
                onClick={(e) => {
                  const field = e.currentTarget.form?.elements.namedItem("delta");
                  if (field instanceof HTMLInputElement) field.value = String(n);
                }}
              >
                +${n}
              </button>
            ))}
          </div>
          <label>
            Plan label
            <select name="plan" defaultValue={u.plan}>
              <option value="free">Free</option>
              <option value="pro">Pro</option>
              <option value="studio">Studio</option>
            </select>
          </label>
          {u.id !== data.me && (
            <label className="admCheck">
              <input type="checkbox" name="suspended" defaultChecked={u.suspended} /> Suspend this account (signs them out everywhere)
            </label>
          )}
          <label>
            Reason (internal)
            <input name="reason" required maxLength={250} placeholder="e.g. Refund for a failed movie" />
          </label>
          <button className="admPrimary" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
        </form>
        <div>
          {!u.verified_at && (
            <section className="admCard">
              <h3>Email not verified</h3>
              <p className="admMuted">They can&apos;t open the studio until they verify. Mark it verified if you confirmed it with them.</p>
              <button
                className="admButton"
                disabled={busy}
                onClick={() => {
                  const reason = prompt("Reason for verifying " + u.email + " by hand:");
                  if (reason?.trim())
                    run({ action: "verify", id: u.id, reason }, "Mark " + u.email + " as verified?", "Email marked verified.");
                }}
              >
                Mark email verified
              </button>
            </section>
          )}
          <form
            className="admCard"
            onSubmit={(e) => {
              e.preventDefault();
              const text = String(new FormData(e.currentTarget).get("note") || "").trim();
              if (text) run({ action: "note", id: u.id, reason: text }, "Save this note?", "Note saved.");
            }}
          >
            <h3>Private note</h3>
            <textarea name="note" rows={3} maxLength={250} placeholder="Only you can see notes, e.g. 'Asked for a wedding movie, follow up Friday'" />
            <button className="admButton" disabled={busy}>Add note</button>
          </form>
          <section className="admCard">
            <h3>Notes and changes</h3>
            <History log={data.log} />
          </section>
        </div>
      </div>
      <section className="admCard">
        <h3>Movies ({data.movies.length})</h3>
        <MoviesTable movies={data.movies} />
      </section>
      <section className="admCard">
        <h3>Orders ({data.orders.length})</h3>
        <OrdersTable orders={data.orders} />
      </section>
    </>
  );
}

function describe(l: Change) {
  if (l.changes.note) return null;
  const parts = Object.entries(l.changes.after)
    .filter(([k, v]) => l.changes.before[k] !== v)
    .map(([k, v]) =>
      k === "credits"
        ? "balance " + money(Number(l.changes.before[k])) + " → " + money(Number(v))
        : k + " " + String(l.changes.before[k] ?? "—") + " → " + String(v ?? "—"),
    );
  return parts.join(" · ") || "No values changed";
}
function History({ log, open }: { log: Change[]; open?: (id: string) => void }) {
  if (!log.length) return <p className="admMuted">Nothing yet.</p>;
  return (
    <ul className="admHistory">
      {log.map((l) => {
        const d = describe(l);
        return (
          <li key={l.id}>
            <div>
              {open && (
                <b className={l.target ? "admLink" : ""} onClick={() => l.target && open(l.target)}>
                  {l.email || "Studio settings"}
                </b>
              )}
              {d ? <span>{d}</span> : <Badge tone="gold">Note</Badge>}
            </div>
            <p>{l.reason}</p>
            <small>{l.actor} · {when(l.created_at)}</small>
          </li>
        );
      })}
    </ul>
  );
}

function MoviesTable({ movies, open }: { movies: Movie[]; open?: (id: string) => void }) {
  if (!movies.length) return <p className="admMuted">No movies.</p>;
  return (
    <div className="admScroll">
      <table className="admTable">
        <thead>
          <tr>
            <th>Movie</th>
            {open && <th>Account</th>}
            <th>Status</th><th>Length</th><th>Quality</th><th>Charged</th>
            {open && <th>HappyWan cost</th>}
            <th>Created</th>
          </tr>
        </thead>
        <tbody>
          {movies.map((m) => (
            <tr key={m.id} onClick={() => open && m.user_id && open(m.user_id)}>
              <td><b>{m.title || "Untitled"}</b>{m.previous && <small> · continuation</small>}</td>
              {open && <td>{m.email}</td>}
              <td><MovieBadge m={m} /></td>
              <td>{m.seconds ? m.seconds + "s" : "—"}</td>
              <td>{m.resolution || "—"}{m.model === "happywan-prime" ? " · Pro" : ""}</td>
              <td>{m.cost == null ? usd(m.held || 0) + " held" : usd(m.cost)}</td>
              {open && <td>{m.cost && m.provider_usd ? dollars(m.provider_usd) : "—"}</td>}
              <td>{when(m.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function OrdersTable({ orders, open }: { orders: Order[]; open?: (id: string) => void }) {
  if (!orders.length) return <p className="admMuted">No orders.</p>;
  return (
    <div className="admScroll">
      <table className="admTable">
        <thead>
          <tr><th>Pack</th>{open && <th>Account</th>}<th>Amount</th><th>Status</th><th>Date</th></tr>
        </thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id} onClick={() => open && o.user_id && open(o.user_id)}>
              <td><b>{packName[o.package_key] || o.package_key}</b></td>
              {open && <td>{o.email}</td>}
              <td>{dollars(o.amount)}</td>
              <td>{o.status === "paid" ? <Badge tone="green">Paid</Badge> : <Badge tone="amber">{o.status}</Badge>}</td>
              <td>{when(o.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MoviesView({ version, expired, open }: { version: number; expired: () => void; open: (id: string) => void }) {
  const [q, setQ] = useState(""),
    [st, setSt] = useState(""),
    [page, go] = useState(0);
  const params = { view: "movies", q, status: st, page: String(page) };
  const { data, error } = useView<{ movies: Movie[]; more: boolean; summary: { n: number; charged_cents: number; provider_usd: number } }>(params, version, expired);
  return (
    <>
      <Toolbar exportHref={"/api/admin?" + new URLSearchParams({ ...params, view: "export", what: "movies" })}>
        <input type="search" placeholder="Search title, email or movie ID" value={q} onChange={(e) => { go(0); setQ(e.target.value); }} aria-label="Search movies" />
        <select value={st} onChange={(e) => { go(0); setSt(e.target.value); }} aria-label="Movie status">
          <option value="">All movies</option>
          <option value="done">Done</option>
          <option value="rendering">Rendering</option>
          <option value="failed">Failed</option>
        </select>
      </Toolbar>
      {error && <p className="admError">{error}</p>}
      {!data ? (
        <p className="admMuted">Loading movies…</p>
      ) : (
        <>
          <div className="admKpis">
            <Kpi label="Movies" value={data.summary.n} />
            <Kpi label="Charged" value={usd(data.summary.charged_cents)} tone="gold" />
            <Kpi label="HappyWan cost ≈" value={dollars(data.summary.provider_usd)} />
            <Kpi label="Margin" value={dollars(data.summary.charged_cents / 100 - data.summary.provider_usd)} />
          </div>
          <MoviesTable movies={data.movies} open={open} />
          <Pager page={page} more={data.more} go={go} />
        </>
      )}
    </>
  );
}

function OrdersView({ version, expired, open }: { version: number; expired: () => void; open: (id: string) => void }) {
  const [q, setQ] = useState(""),
    [st, setSt] = useState(""),
    [page, go] = useState(0);
  const params = { view: "orders", q, status: st, page: String(page) };
  const { data, error } = useView<{ orders: Order[]; more: boolean; summary: { n: number; paid: number } }>(params, version, expired);
  return (
    <>
      <Toolbar exportHref={"/api/admin?" + new URLSearchParams({ ...params, view: "export", what: "orders" })}>
        <input type="search" placeholder="Search email or order ID" value={q} onChange={(e) => { go(0); setQ(e.target.value); }} aria-label="Search orders" />
        <select value={st} onChange={(e) => { go(0); setSt(e.target.value); }} aria-label="Order status">
          <option value="">All orders</option>
          <option value="paid">Paid</option>
          <option value="open">Not paid</option>
        </select>
      </Toolbar>
      {error && <p className="admError">{error}</p>}
      {!data ? (
        <p className="admMuted">Loading orders…</p>
      ) : (
        <>
          <div className="admKpis">
            <Kpi label="Orders" value={data.summary.n} />
            <Kpi label="Paid" value={dollars(data.summary.paid)} tone="gold" />
          </div>
          <OrdersTable orders={data.orders} open={open} />
          <Pager page={page} more={data.more} go={go} />
          <p className="admMuted">Refunds and disputes are handled in your Stripe dashboard.</p>
        </>
      )}
    </>
  );
}

function SettingsView({ version, expired, saved }: { version: number; expired: () => void; saved: (m: string) => void }) {
  const { data, error } = useView<Config>({ view: "settings" }, version, expired);
  const [busy, setBusy] = useState(false);
  const [note, say] = useState("");
  if (error) return <p className="admError">{error}</p>;
  if (!data) return <p className="admMuted">Loading settings…</p>;
  return (
    <div className="admGrid2">
      <form
        className="admCard"
        key={data.settings.revision}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!confirm("Publish these settings to the studio?")) return;
          const f = new FormData(e.currentTarget);
          setBusy(true);
          try {
            await act({
              action: "settings",
              revision: data.settings.revision,
              registrations: f.has("registrations"),
              notice: f.get("notice"),
              reason: f.get("reason"),
            });
            saved("Settings published.");
          } catch (err) {
            if (err instanceof Expired) expired();
            else say((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <h3>Studio</h3>
        <label className="admCheck">
          <input type="checkbox" name="registrations" defaultChecked={data.settings.registrations} /> Allow new sign-ups
        </label>
        <p className="admMuted">Existing customers can still sign in while sign-ups are paused.</p>
        <label>
          Announcement shown in every studio
          <textarea rows={3} maxLength={220} name="notice" defaultValue={data.settings.notice} placeholder="Leave blank to hide it" />
        </label>
        <label>
          Reason (internal)
          <input name="reason" required maxLength={250} />
        </label>
        {note && <p className="admError">{note}</p>}
        <button className="admPrimary" disabled={busy}>{busy ? "Saving…" : "Publish settings"}</button>
      </form>
      <section className="admCard">
        <h3>Sign-in providers</h3>
        {(["google", "apple"] as const).map((p) => (
          <div key={p} className="admProvider">
            <b>{p === "google" ? "Google" : "Apple"}</b>{" "}
            {data.providers[p] ? <Badge tone="green">Configured</Badge> : <Badge tone="amber">Setup required</Badge>}
            <p className="admMuted">Return URL</p>
            <code>{data.origin}/api/auth/{p}/callback</code>
          </div>
        ))}
        <p className="admMuted">Credentials live in the Railway production variables for the 7stories service.</p>
      </section>
    </div>
  );
}

// ---------- shell ----------
export default function Admin() {
  const [tab, setTab] = useState<Tab>("Overview"),
    [person, setPerson] = useState<string>(),
    [version, setVersion] = useState(0),
    [notice, setNotice] = useState(""),
    [expired, setExpired] = useState(false);
  const expire = useCallback(() => setExpired(true), []);
  const overview = useView<Overview>(tab === "Overview" && !person ? { view: "overview" } : null, version, expire);
  const activity = useView<{ log: Change[] }>(tab === "Activity" && !person ? { view: "activity" } : null, version, expire);
  const open = (id: string) => {
    setPerson(id);
    setNotice("");
    window.scrollTo(0, 0);
  };
  const saved = (m: string) => {
    setNotice(m);
    setVersion((v) => v + 1);
  };
  if (expired)
    return (
      <main className="adm admExpired">
        <h1>Owner session expired</h1>
        <a href="/admin">Verify again →</a>
      </main>
    );
  const log = activity.data?.log;
  return (
    <main className="adm">
      <aside className="admSide">
        <Link href="/" className="admLogo">
          <Image width={120} height={40} style={{ height: "auto" }} src="/logo.svg" alt="7Stories" />
        </Link>
        <small>Admin</small>
        <nav>
          {TABS.map((t) => (
            <button
              key={t}
              aria-pressed={tab === t && !person}
              onClick={() => {
                setTab(t);
                setPerson(undefined);
                setNotice("");
              }}
            >
              {t}
            </button>
          ))}
          <a href="/admin/films">Showcase films</a>
        </nav>
        <div className="admSideFoot">
          <a href="/dashboard">Open studio ↗</a>
          <button
            onClick={async () => {
              await fetch("/api/auth/logout", { method: "POST" });
              location.replace("/login");
            }}
          >
            Sign out
          </button>
        </div>
      </aside>
      <section className="admMain">
        <header className="admHead">
          <h1>{person ? "User" : tab}</h1>
          <button className="admButton" onClick={() => setVersion((v) => v + 1)}>Refresh</button>
        </header>
        {notice && <p className="admStatus" role="status">{notice}</p>}
        {person ? (
          <UserView id={person} version={version} expired={expire} back={() => setPerson(undefined)} saved={saved} />
        ) : tab === "Overview" ? (
          overview.error ? <p className="admError">{overview.error}</p> : overview.data ? <OverviewView data={overview.data} open={open} /> : <p className="admMuted">Loading overview…</p>
        ) : tab === "Users" ? (
          <UsersView version={version} expired={expire} open={open} />
        ) : tab === "Movies" ? (
          <MoviesView version={version} expired={expire} open={open} />
        ) : tab === "Orders" ? (
          <OrdersView version={version} expired={expire} open={open} />
        ) : tab === "Activity" ? (
          <section className="admCard">
            <h3>Latest 100 admin changes and notes</h3>
            {log ? <History log={log} open={open} /> : <p className="admMuted">Loading…</p>}
          </section>
        ) : (
          <SettingsView version={version} expired={expire} saved={saved} />
        )}
      </section>
    </main>
  );
}
