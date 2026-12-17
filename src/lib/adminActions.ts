import { pool } from "./movies";
// Applies one owner change in a transaction and records it in seven.owner_log.
const plans = ["free", "pro", "studio"];
const failure = (error: string, status = 400) =>
  Response.json({ error }, { status });
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function applyChange(actor: { id: string }, b: any) {
  if (
    typeof b?.reason !== "string" ||
    !b.reason.trim() ||
    b.reason.length > 250
  )
    return failure("Provide a reason.");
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
    } else if (b.action === "note") {
      // A private note on an account, kept in the change log.
      if (typeof b.id !== "string" || !/^[-a-f0-9]{36}$/.test(b.id))
        throw Error("invalid");
      if (!(await db.query("select 1 from seven.profiles where id=$1", [b.id])).rows.length)
        throw Error("invalid");
      target = b.id;
      changes = { before: {}, after: {}, note: true };
    } else if (b.action === "verify") {
      // Mark the account's current email as verified, for support cases.
      if (typeof b.id !== "string" || !/^[-a-f0-9]{36}$/.test(b.id))
        throw Error("invalid");
      const row = (
        await db.query(
          `select p.email,v.user_id is not null as verified from seven.profiles p
           left join seven.verified_emails v on v.user_id=p.id and v.email=p.email where p.id=$1 for update of p`,
          [b.id],
        )
      ).rows[0];
      if (!row?.email || row.verified) throw Error("changed");
      await db.query(
        `insert into seven.verified_emails(user_id,email) values($1,$2)
         on conflict(user_id) do update set email=excluded.email,verified_at=now()`,
        [b.id, row.email],
      );
      target = b.id;
      changes = { before: { verified: false }, after: { verified: true } };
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
      return failure("Details changed. Refresh before saving.", 409);
    if (message === "balance") return failure("The balance cannot go below zero.");
    return failure(
      "Unable to save. Check the values and try again.",
      message === "invalid" ? 400 : 500,
    );
  } finally {
    db.release();
  }
}
