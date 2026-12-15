import { isSocial, socialUser, confirmIdentity } from "@/lib/socialSession";
import { unlock, isOwner } from "@/lib/owner";
import { applyReceipts } from "@/lib/stripeReceipts";
import { randomInt, createHmac } from "node:crypto";
import { getSessionToken } from "@/lib/session";
import { pool } from "@/lib/movies";
import { allowRequest, getUserFromToken } from "@/lib/supabase";
export async function POST(req: Request) {
  const token = await getSessionToken();
  const pending = isSocial(token) ? await socialUser(token, false) : null;
  const u = pending ?? (await getUserFromToken(token));
  const fail = (error: string, status = 400) =>
    Response.json({ error }, { status });
  if (!u?.email) return fail("Sign in again.", 401);
  const key =
    process.env.SUPABASE_REST_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return fail("Verification unavailable.", 503);
  const body = await req.json().catch(() => null);
  const hash = (code: string) =>
    createHmac("sha256", key)
      .update(
        JSON.stringify([
          "verify",
          u.id,
          u.email,
          code,
          pending || isOwner(u.email) ? token : null,
        ]),
      )
      .digest("hex");
  if (body?.action === "send") {
    const { RESEND_API_KEY, EMAIL_FROM } = process.env;
    if (!RESEND_API_KEY || !EMAIL_FROM)
      return fail(
        "Email delivery is unavailable. Please try again later.",
        503,
      );
    if (
      !(await allowRequest("verify:" + u.id, 5)) ||
      !(await allowRequest("verify-all", 300))
    )
      return fail("Sending limit reached. Try again in an hour.", 429);
    const code = String(randomInt(100000, 1000000));
    const digest = hash(code);
    const r = await pool.query(
      "insert into seven.email_challenges as c(user_id,digest,expires_at) values($1,$2,now()+interval '10 minutes') on conflict(user_id) do update set digest=excluded.digest, expires_at=excluded.expires_at, attempts=0 where c.expires_at < now()+interval '9 minutes'",
      [u.id, digest],
    );
    if (!r.rowCount)
      return fail("Wait a minute before requesting another code.", 429);
    const sent = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + RESEND_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: EMAIL_FROM,
        to: [u.email],
        subject: isOwner(u.email)
          ? "Confirm 7Stories owner access"
          : "Verify your 7Stories account",
        text:
          (isOwner(u.email)
            ? "Your 7Stories owner access code is "
            : "Your verification code is ") +
          code +
          ". It expires in 10 minutes. Never share this code. If you did not request it, ignore this email.",
      }),
      signal: AbortSignal.timeout(10000),
    }).catch(() => null);
    if (!sent?.ok) {
      await pool.query(
        "delete from seven.email_challenges where user_id=$1 and digest=$2",
        [u.id, digest],
      );
      return fail("We couldn't send your code. Please try later.", 503);
    }
    return Response.json({ sent: true });
  }
  if (typeof body?.code !== "string" || !/^\d{6}$/.test(body.code))
    return fail("Enter six digits.");
  const result = await pool.query(
    `with checked as (
 update seven.email_challenges set attempts=case when digest=$2 then 5 else attempts+1 end where user_id=$1 and attempts<5 and expires_at>now() returning digest)
 insert into seven.verified_emails(user_id,email) select $1,$3 from checked where digest=$2
 on conflict(user_id) do update set email=excluded.email,verified_at=now()`,
    [u.id, hash(body.code), u.email],
  );
  if (result.rowCount) {
    const active = pending ? await confirmIdentity(token!) : token;
    if (!active) return fail("Sign in again to continue.", 409);
    if (isOwner(u.email)) await unlock(active);
    await applyReceipts(u.email);
  }
  return result.rowCount
    ? Response.json({ verified: true })
    : fail("Incorrect or expired code. Request a new one after five attempts.");
}
