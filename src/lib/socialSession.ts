import { createHash, randomBytes } from "node:crypto";
import { pool } from "./movies";
import { setSessionCookie } from "./session";
export const hash = (s: string) =>
  createHash("sha256").update(s).digest("base64url");
export const random = () => randomBytes(32).toString("base64url");
export function isSocial(token?: string | null): token is `social_${string}` {
  return !!token?.startsWith("social_");
}
export async function socialUser(token: string, ready = true) {
  const { rows } = await pool.query(
    `select p.id,p.email from seven.social_sessions s join seven.profiles p
 on s.user_id=p.id and lower(p.email)=s.email where s.digest=$1 and s.ready=$2 and s.expires_at>now() and not p.suspended`,
    [hash(token), ready],
  );
  return rows[0] as { id: string; email: string } | undefined;
}
export async function startSession(
  provider: string,
  subject: string,
  id: string,
  email: string,
  linked: boolean,
) {
  const token = "social_" + random();
  await pool.query(
    `insert into seven.social_sessions(digest,provider,subject,user_id,email,ready,expires_at)
 values($1,$2,$3,$4,$5,$6,now()+case when $6 then interval '7 days' else interval '20 minutes' end)`,
    [hash(token), provider, subject, id, email, linked],
  );
  await setSessionCookie(token, linked ? 604800 : 1200);
}
export async function confirmIdentity(token: string) {
  const fresh = "social_" + random();
  const result = await pool.query(
    `with pending as (
 delete from seven.social_sessions where digest=$1 and not ready and expires_at>now() returning *
 ), linked as (
 insert into seven.social_identities(provider,subject,user_id,email)
 select provider,subject,user_id,email from pending
 on conflict do nothing returning *
 ) insert into seven.social_sessions(digest,provider,subject,user_id,email,ready,expires_at)
 select $2,provider,subject,user_id,email,true,now()+interval '7 days' from linked`,
    [hash(token), hash(fresh)],
  );
  if (!result.rowCount) return null;
  await setSessionCookie(fresh, 604800);
  return fresh;
}
