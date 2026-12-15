import { createHmac } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

export function hasSupabase() {
  return !!(
    (process.env.SUPABASE_AUTH_URL &&
      process.env.SUPABASE_REST_URL &&
      process.env.SUPABASE_REST_SECRET) ||
    (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY)
  );
}

// Only the internal REST service trusts this short-lived token. Never send it to GoTrue.
function restToken(secret: string) {
  const encode = (v: object) =>
    Buffer.from(JSON.stringify(v)).toString("base64url");
  const body =
    encode({ alg: "HS256", typ: "JWT" }) +
    "." +
    encode({ role: "seven_api", exp: Math.floor(Date.now() / 1000) + 90 });
  return (
    body + "." + createHmac("sha256", secret).update(body).digest("base64url")
  );
}

export function getSupabaseAdmin() {
  const auth = process.env.SUPABASE_AUTH_URL,
    rest = process.env.SUPABASE_REST_URL,
    secret = process.env.SUPABASE_REST_SECRET;
  const options = {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  };
  // Isolate sign-in state between requests.
  if (!auth || !rest || !secret)
    return createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: options },
    );
  return createClient(auth, "internal", {
    auth: options,
    global: {
      fetch: async (input, init) => {
        const u = new URL(input instanceof Request ? input.url : String(input));
        const headers = new Headers(init?.headers);
        headers.delete("apikey");
        if (u.pathname.startsWith("/rest/v1/")) {
          headers.set("Authorization", "Bearer " + restToken(secret));
          headers.set("Accept-Profile", "seven");
          headers.set("Content-Profile", "seven");
          return fetch(rest + u.pathname.slice(8) + u.search, {
            ...init,
            headers,
            redirect: "error",
            cache: "no-store",
          });
        }
        if (!u.pathname.startsWith("/auth/v1/"))
          throw Error("Unsupported Supabase endpoint");
        if (headers.get("Authorization") === "Bearer internal")
          headers.delete("Authorization");
        return fetch(auth + u.pathname.slice(8) + u.search, {
          ...init,
          headers,
          redirect: "error",
          cache: "no-store",
        });
      },
    },
  });
}

export async function getUserFromToken(token?: string | null) {
  if (!token) return null;
  const {isSocial,socialUser}=await import("./socialSession");
  if(isSocial(token))return (await socialUser(token))??null;
  const { data, error } = await getSupabaseAdmin().auth.getUser(token);
  if (error || !data.user) return null;
  const { pool } = await import("./movies");
  const account = await pool.query(
    "select suspended from seven.profiles where id=$1",
    [data.user.id],
  );
  return account.rows[0]?.suspended === false ? data.user : null;
}

export async function allowRequest(bucket: string, ceiling: number) {
  if (!process.env.SUPABASE_REST_URL) return true;
  const { data, error } = await getSupabaseAdmin().rpc("allow_request", {
    bucket,
    ceiling,
  });
  return !error && data === true;
}

export async function getVerifiedUser(token?: string | null) {
  const user = await getUserFromToken(token);
  if (!user?.email) return null;
  const { pool } = await import("./movies");
  const { rows } = await pool.query(
    "select 1 from seven.verified_emails where user_id=$1 and email=$2",
    [user.id, user.email],
  );
  return rows.length ? user : null;
}
