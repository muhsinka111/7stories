import { createHash } from "node:crypto";
import { pool } from "./movies";
import { packCredits, type CreditPack } from "./credits";

function digest(email: string) {
  return createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
}

export async function recordReceipt(
  session: string,
  email: string,
  pack: CreditPack,
) {
  await pool.query(
    `insert into seven.stripe_receipts(checkout_id,email_hash,package_key,credits,amount_usd)
 values($1,$2,$3,$4,$5) on conflict(checkout_id) do nothing`,
    [session, digest(email), pack.key, packCredits(pack), pack.usd],
  );
  await applyReceipts(email);
}

// Lock each pending receipt once. All three writes commit or roll back together.
export async function applyReceipts(email: string) {
  await pool.query(
    `with recipient as (
 select user_id from seven.verified_emails where lower(email)=$1
 order by verified_at desc limit 1
 ), claimed as (
 update seven.stripe_receipts r set applied_at=now() from recipient u
 where r.email_hash=$2 and r.applied_at is null
 returning r.checkout_id,r.package_key,r.credits,r.amount_usd,u.user_id
 ), paid as (
 insert into seven.purchases(user_id,package_key,credits,amount_usd,status,checkout_id)
 select user_id,package_key,credits,amount_usd,'paid',checkout_id from claimed
 on conflict(checkout_id) do nothing returning user_id,credits
 ) update seven.profiles p set credits=p.credits+g.total
 from (select user_id,sum(credits) as total from paid group by user_id) g where p.id=g.user_id`,
    [email.trim().toLowerCase(), digest(email)],
  );
}
