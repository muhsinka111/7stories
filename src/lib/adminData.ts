// Read-only queries for the owner console. Balances are stored in 5-cent
// units; charges (renders.cost, renders.held) are in cents; purchases in USD.
import { pool } from "./movies";

const PAGE = 25;
const page = (n: unknown) =>
  Math.min(100000, Math.max(0, parseInt(String(n ?? 0)) || 0));
const text = (s: unknown, max = 255) => String(s ?? "").trim().slice(0, max);

// Last time we saw the account do something: joined, rendered or paid.
const lastActive = `greatest(p.created_at,
  coalesce((select max(created_at) from seven.renders where owner_id=p.id), p.created_at),
  coalesce((select max(created_at) from seven.purchases where user_id=p.id), p.created_at))`;

export async function overview() {
  const [totals, daily, recentUsers, recentOrders, recentMovies, stuck] =
    await Promise.all([
      pool.query(`select
  (select count(*)::int from seven.profiles) as users,
  (select count(*)::int from seven.profiles where created_at>now()-interval '7 days') as new7,
  (select count(*)::int from seven.profiles where created_at>now()-interval '30 days') as new30,
  (select count(*)::int from seven.profiles p join seven.verified_emails v on v.user_id=p.id and v.email=p.email) as verified,
  (select count(*)::int from seven.profiles where suspended) as suspended,
  (select count(distinct user_id)::int from seven.purchases where status='paid') as paying,
  (select count(distinct owner_id)::int from seven.renders where cost>0) as creators,
  (select coalesce(sum(amount_usd),0)::float from seven.purchases where status='paid') as revenue,
  (select coalesce(sum(amount_usd),0)::float from seven.purchases where status='paid' and created_at>now()-interval '30 days') as revenue30,
  (select coalesce(sum(amount_usd),0)::float from seven.purchases where status='paid' and created_at>now()-interval '7 days') as revenue7,
  (select count(*)::int from seven.purchases where status<>'paid') as open_orders,
  (select count(*)::int from seven.renders where cost>0) as movies,
  (select count(*)::int from seven.renders where cost>0 and created_at>now()-interval '7 days') as movies7,
  (select count(*)::int from seven.renders where cost=0 and task is not null and created_at>now()-interval '7 days') as failed7,
  (select count(*)::int from seven.renders where cost is null) as rendering,
  (select coalesce(sum(cost),0)::int from seven.renders where cost>0) as charged_cents,
  (select coalesce(sum(coalesce((payload->>'apiCost')::numeric,(payload->>'motion')::numeric,0)+coalesce((payload->>'spent')::numeric,0)),0)::float
     from seven.renders where cost>0) as provider_usd,
  (select coalesce(sum(credits),0)::float*0.05 from seven.profiles) as balances_usd`),
      pool.query(`select d::date::text as day,
  (select count(*)::int from seven.profiles where created_at::date=d::date) as signups,
  (select count(*)::int from seven.renders where cost>0 and created_at::date=d::date) as movies,
  (select coalesce(sum(amount_usd),0)::float from seven.purchases where status='paid' and created_at::date=d::date) as revenue
  from generate_series(current_date-29, current_date, interval '1 day') d order by d`),
      pool.query(
        `select id,email,created_at from seven.profiles order by created_at desc limit 8`,
      ),
      pool.query(`select o.id,o.package_key,o.amount_usd::float as amount,o.status,o.created_at,p.email,p.id as user_id
  from seven.purchases o join seven.profiles p on p.id=o.user_id order by o.created_at desc limit 8`),
      pool.query(`select r.id,r.cost,r.created_at,p.email,p.id as user_id,r.payload->'story'->>'title' as title,
  (r.payload->>'total')::int as seconds,r.payload->>'resolution' as resolution
  from seven.renders r join seven.profiles p on p.id=r.owner_id where r.task is not null
  order by r.created_at desc limit 8`),
      pool.query(`select r.id,r.created_at,p.email,p.id as user_id,r.held
  from seven.renders r join seven.profiles p on p.id=r.owner_id
  where r.cost is null and r.created_at<now()-interval '1 hour' order by r.created_at limit 20`),
    ]);
  const t = totals.rows[0];
  return {
    totals: t,
    funnel: [
      ["Signed up", t.users],
      ["Verified email", t.verified],
      ["Made a movie", t.creators],
      ["Paid", t.paying],
    ],
    daily: daily.rows,
    recentUsers: recentUsers.rows,
    recentOrders: recentOrders.rows,
    recentMovies: recentMovies.rows,
    stuck: stuck.rows,
  };
}

const userFilters: Record<string, string> = {
  free: "p.plan='free'",
  pro: "p.plan='pro'",
  studio: "p.plan='studio'",
  verified: "v.user_id is not null",
  pending: "v.user_id is null",
  suspended: "p.suspended",
  paying: "exists(select 1 from seven.purchases where user_id=p.id and status='paid')",
  nomovie: "not exists(select 1 from seven.renders where owner_id=p.id and cost>0)",
  active7: `${lastActive}>now()-interval '7 days'`,
};
const userSorts: Record<string, string> = {
  joined: "p.created_at desc",
  active: "last_active desc",
  balance: "p.credits desc",
  paid: "paid desc",
  movies: "movies desc",
  email: "p.email asc",
};
const userColumns = `p.id,p.email,p.created_at,p.plan,p.credits::float as credits,p.suspended,v.verified_at,
 (select count(*)::int from seven.renders r where r.owner_id=p.id and r.cost>0) as movies,
 (select coalesce(sum(amount_usd),0)::float from seven.purchases where user_id=p.id and status='paid') as paid,
 ${lastActive} as last_active`;
function userWhere(q: string, filter: string) {
  return `from seven.profiles p left join seven.verified_emails v on v.user_id=p.id and v.email=p.email
 where (strpos(lower(coalesce(p.email,'')),lower($1))>0 or p.id::text=$1 or $1='')
 and ${userFilters[filter] ?? "true"}`;
}

export async function users(params: URLSearchParams, all = false) {
  const q = text(params.get("q")),
    filter = text(params.get("filter"), 20),
    sort = userSorts[text(params.get("sort"), 20)] ?? userSorts.joined,
    n = page(params.get("page"));
  const [rows, count] = await Promise.all([
    pool.query(
      `select ${userColumns} ${userWhere(q, filter)} order by ${sort},p.id ${
        all ? "limit 10000" : `limit ${PAGE + 1} offset ${n * PAGE}`
      }`,
      [q],
    ),
    pool.query(`select count(*)::int as n ${userWhere(q, filter)}`, [q]),
  ]);
  return {
    users: all ? rows.rows : rows.rows.slice(0, PAGE),
    more: !all && rows.rows.length > PAGE,
    total: count.rows[0].n,
  };
}

export async function user(id: string) {
  if (!/^[-a-f0-9]{36}$/.test(id)) return null;
  const [profile, movies, orders, log] = await Promise.all([
    pool.query(
      `select ${userColumns},
  (select count(*)::int from seven.renders where owner_id=p.id and cost=0 and task is not null) as failed,
  (select count(*)::int from seven.renders where owner_id=p.id and cost is null) as rendering,
  (select coalesce(sum(cost),0)::int from seven.renders where owner_id=p.id and cost>0) as charged_cents,
  exists(select 1 from seven.social_identities where user_id=p.id) as social
  from seven.profiles p left join seven.verified_emails v on v.user_id=p.id and v.email=p.email where p.id=$1`,
      [id],
    ),
    pool.query(
      `select id,cost,held,created_at,payload->'story'->>'title' as title,(payload->>'total')::int as seconds,
  payload->>'resolution' as resolution,payload->>'model' as model,payload->>'previous' as previous
  from seven.renders where owner_id=$1 and task is not null order by created_at desc limit 50`,
      [id],
    ),
    pool.query(
      `select id,package_key,credits,amount_usd::float as amount,status,created_at from seven.purchases
  where user_id=$1 order by created_at desc limit 50`,
      [id],
    ),
    pool.query(
      `select l.id,l.created_at,l.reason,l.changes,a.email as actor from seven.owner_log l
  left join seven.profiles a on a.id=l.actor where l.target=$1 order by l.created_at desc limit 50`,
      [id],
    ),
  ]);
  if (!profile.rows[0]) return null;
  return {
    user: profile.rows[0],
    movies: movies.rows,
    orders: orders.rows,
    log: log.rows,
  };
}

const movieStatus: Record<string, string> = {
  done: "r.cost>0",
  failed: "r.cost=0",
  rendering: "r.cost is null",
};
function movieWhere(q: string, status: string) {
  return `from seven.renders r join seven.profiles p on p.id=r.owner_id
 where r.task is not null and ${movieStatus[status] ?? "true"}
 and ($1='' or strpos(lower(coalesce(p.email,'')),lower($1))>0
   or strpos(lower(coalesce(r.payload->'story'->>'title','')),lower($1))>0 or r.id::text=$1)`;
}
export async function movies(params: URLSearchParams, all = false) {
  const q = text(params.get("q")),
    status = text(params.get("status"), 20),
    n = page(params.get("page"));
  const [rows, sums] = await Promise.all([
    pool.query(
      `select r.id,r.cost,r.held,r.created_at,p.email,p.id as user_id,
  r.payload->'story'->>'title' as title,(r.payload->>'total')::int as seconds,
  r.payload->>'resolution' as resolution,r.payload->>'model' as model,r.payload->>'previous' as previous,
  (coalesce((r.payload->>'apiCost')::numeric,(r.payload->>'motion')::numeric,0)+coalesce((r.payload->>'spent')::numeric,0))::float as provider_usd
  ${movieWhere(q, status)} order by r.created_at desc ${
    all ? "limit 10000" : `limit ${PAGE + 1} offset ${n * PAGE}`
  }`,
      [q],
    ),
    pool.query(
      `select count(*)::int as n,coalesce(sum(r.cost) filter(where r.cost>0),0)::int as charged_cents,
  coalesce(sum(coalesce((r.payload->>'apiCost')::numeric,(r.payload->>'motion')::numeric,0)+coalesce((r.payload->>'spent')::numeric,0)) filter(where r.cost>0),0)::float as provider_usd
  ${movieWhere(q, status)}`,
      [q],
    ),
  ]);
  return {
    movies: all ? rows.rows : rows.rows.slice(0, PAGE),
    more: !all && rows.rows.length > PAGE,
    summary: sums.rows[0],
  };
}

function orderWhere() {
  return `from seven.purchases o join seven.profiles p on p.id=o.user_id
 where ($2='' or ($2='paid' and o.status='paid') or ($2='open' and o.status<>'paid'))
 and ($1='' or strpos(lower(coalesce(p.email,'')),lower($1))>0 or o.package_key=$1 or o.id::text=$1)`;
}
export async function orders(params: URLSearchParams, all = false) {
  const q = text(params.get("q")),
    status = text(params.get("status"), 20),
    n = page(params.get("page"));
  const [rows, sums] = await Promise.all([
    pool.query(
      `select o.id,o.package_key,o.credits,o.amount_usd::float as amount,o.status,o.created_at,o.checkout_id,p.email,p.id as user_id
  ${orderWhere()} order by o.created_at desc ${
    all ? "limit 10000" : `limit ${PAGE + 1} offset ${n * PAGE}`
  }`,
      [q, status],
    ),
    pool.query(
      `select count(*)::int as n,coalesce(sum(o.amount_usd) filter(where o.status='paid'),0)::float as paid
  ${orderWhere()}`,
      [q, status],
    ),
  ]);
  return {
    orders: all ? rows.rows : rows.rows.slice(0, PAGE),
    more: !all && rows.rows.length > PAGE,
    summary: sums.rows[0],
  };
}

export async function activity() {
  return (
    await pool.query(`select l.id,l.created_at,l.changes,l.reason,l.target,p.email,a.email as actor from seven.owner_log l
 left join seven.profiles p on p.id=l.target left join seven.profiles a on a.id=l.actor order by l.created_at desc limit 100`)
  ).rows;
}

// Spreadsheet-safe CSV: quote every cell and neutralize formula prefixes.
export function csv(rows: Record<string, unknown>[], columns: string[]) {
  const cell = (v: unknown) => {
    let s = v instanceof Date ? v.toISOString() : v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  };
  return [columns.join(","), ...rows.map((r) => columns.map((c) => cell(r[c])).join(","))].join("\r\n");
}
