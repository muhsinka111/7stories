import { enabled } from "@/lib/signin";
import { base } from "@/lib/site";
import { owner, studioSettings } from "@/lib/owner";
import { pool } from "@/lib/movies";
const fail = (error: string, status = 400) =>
  Response.json({ error }, { status });
const plans = ["free", "pro", "studio"];
export async function GET(req: Request) {
  const actor = await owner();
  if (!actor) return fail("Verify owner access again.", 403);
  const s = new URL(req.url).searchParams;
  const page = Math.min(
    1000000,
    Math.max(0, parseInt(s.get("page") || "0") || 0),
  );
  const q = (s.get("q") || "").trim().slice(0, 255),
    filter = s.get("filter") || "";
  const [users, totals, log, settings] = await Promise.all([
    pool.query(
      `select p.id,p.email,p.created_at,p.plan,p.credits::float as credits,p.suspended,v.verified_at,
 (select count(*)::int from seven.movies m join seven.renders r using(id) where r.owner_id=p.id and r.cost>0) as movies,
 (select coalesce(sum(amount_usd),0)::float from seven.purchases where user_id=p.id and status='paid') as paid
 from seven.profiles p left join seven.verified_emails v on v.user_id=p.id and v.email=p.email
 where (strpos(lower(p.email),lower($1))>0 or p.id::text=$1 or $1='') and
 ($2='' or p.plan=$2 or ($2='suspended' and p.suspended) or ($2='pending' and v.user_id is null) or ($2='verified' and v.user_id is not null))
 order by p.created_at desc,p.id limit 26 offset $3`,
      [q, filter, page * 25],
    ),
    pool.query(`select count(*)::int as users,count(v.user_id)::int as verified,count(*) filter(where suspended)::int as suspended,
 (select coalesce(sum(amount_usd),0)::float from seven.purchases where status='paid') as revenue
 from seven.profiles p left join seven.verified_emails v on p.id=v.user_id and p.email=v.email`),
    pool.query(`select l.id,l.created_at,l.changes,l.reason,p.email,a.email as actor from seven.owner_log l
 left join seven.profiles p on p.id=l.target left join seven.profiles a on a.id=l.actor order by l.created_at desc limit 50`),
    studioSettings(),
  ]);
  return Response.json(
    {
      providers: enabled(),
      origin: base,
      me: actor.id,
      users: users.rows.slice(0, 25),
      more: users.rows.length > 25,
      totals: totals.rows[0],
      log: log.rows,
      settings,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
export async function POST(req: Request) {
  if (
    req.headers.get("x-studio-action") !== "owner" ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return fail("Invalid request.", 403);
  const actor = await owner();
  if (!actor) return fail("Verify owner access again.", 403);
  const b = await req.json().catch(() => null);
  if (
    typeof b?.reason !== "string" ||
    !b.reason.trim() ||
    b.reason.length > 250
  )
    return fail("Provide a reason.");
  const db = await pool.connect();
  try {
    await db.query("begin");
    let changes,
      target = null;
    if (b.action === "settings") {
      if (
        typeof b.registrations !== "boolean" ||
        typeof b.notice !== "string" ||
        b.notice.length > 220 ||
        !Number.isInteger(b.revision)
      )
        throw Error("invalid");
      const old = (
        await db.query(
          "select registrations,notice,revision from seven.studio_settings where singleton for update",
        )
      ).rows[0];
      if (b.revision !== old.revision) throw Error("changed");
      const after = { registrations: b.registrations, notice: b.notice.trim() };
      await db.query(
        "update seven.studio_settings set registrations=$1,notice=$2,revision=revision+1 where singleton",
        [after.registrations, after.notice],
      );
      changes = { before: old, after };
    } else if (b.action === "account") {
      if (
        typeof b.id !== "string" ||
        !/^[-a-f0-9]{36}$/.test(b.id) ||
        !plans.includes(b.plan) ||
        typeof b.suspended !== "boolean" ||
        !Number.isInteger(b.delta) ||
        Math.abs(b.delta) > 100000
      )
        throw Error("invalid");
      const before = (
        await db.query(
          "select plan,suspended,credits::float as credits from seven.profiles where id=$1 for update",
          [b.id],
        )
      ).rows[0];
      if (
        !before ||
        before.plan !== b.previous?.plan ||
        before.suspended !== b.previous?.suspended ||
        before.credits !== b.previous?.credits
      )
        throw Error("changed");
      if (b.id === actor.id && b.suspended) throw Error("invalid");
      if (before.credits + b.delta < 0) throw Error("balance");
      const after = (
        await db.query(
          "update seven.profiles set plan=$2,suspended=$3,credits=credits+$4 where id=$1 returning plan,suspended,credits::float as credits",
          [b.id, b.plan, b.suspended, b.delta],
        )
      ).rows[0];
      target = b.id;
      changes = { before, after, delta: b.delta };
    } else throw Error("invalid");
    await db.query(
      "insert into seven.owner_log(actor,target,reason,changes) values($1,$2,$3,$4)",
      [actor.id, target, b.reason.trim(), changes],
    );
    await db.query("commit");
    return Response.json({ ok: true });
  } catch (e) {
    await db.query("rollback");
    const message = e instanceof Error ? e.message : "";
    if (message === "changed")
      return fail("Details changed. Refresh before saving.", 409);
    if (message === "balance") return fail("The balance cannot go below zero.");
    return fail(
      "Unable to save. Check the values and try again.",
      message === "invalid" ? 400 : 500,
    );
  } finally {
    db.release();
  }
}
