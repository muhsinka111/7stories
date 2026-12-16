import { createRemoteJWKSet, importPKCS8, jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { pool } from "./movies";
import { base } from "./site";
import { allowRequest, getSupabaseAdmin } from "./supabase";
import { studioSettings } from "./owner";
import { hash, random, startSession } from "./socialSession";

const settings = {
  google: {
    authorize: "https://accounts.google.com/o/oauth2/v2/auth",
    token: "https://oauth2.googleapis.com/token",
    issuer: ["https://accounts.google.com", "accounts.google.com"],
    keys: createRemoteJWKSet(
      new URL("https://www.googleapis.com/oauth2/v3/certs"),
    ),
  },
  apple: {
    authorize: "https://appleid.apple.com/auth/authorize",
    token: "https://appleid.apple.com/auth/token",
    issuer: ["https://appleid.apple.com"],
    keys: createRemoteJWKSet(new URL("https://appleid.apple.com/auth/keys")),
  },
};
export function enabled() {
  const e = process.env;
  return {
    google: !!(e.GOOGLE_CLIENT_ID && e.GOOGLE_CLIENT_SECRET),
    apple: !!(
      e.APPLE_CLIENT_ID &&
      e.APPLE_TEAM_ID &&
      e.APPLE_KEY_ID &&
      e.APPLE_PRIVATE_KEY
    ),
  };
}
function config(p: string) {
  if ((p !== "google" && p !== "apple") || !enabled()[p]) return;
  return {
    ...settings[p],
    client: (p === "google"
      ? process.env.GOOGLE_CLIENT_ID
      : process.env.APPLE_CLIENT_ID)!,
    callback: base + "/api/auth/" + p + "/callback",
    cookie: "__Host-seven-" + p,
  };
}
async function secret(p: string, client: string) {
  if (p === "google") return process.env.GOOGLE_CLIENT_SECRET!;
  const key = await importPKCS8(
    process.env.APPLE_PRIVATE_KEY!.replace(/\\n/g, "\n"),
    "ES256",
  );
  return new SignJWT({})
    .setProtectedHeader({ alg: "ES256", kid: process.env.APPLE_KEY_ID! })
    .setIssuer(process.env.APPLE_TEAM_ID!)
    .setSubject(client)
    .setAudience("https://appleid.apple.com")
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(key);
}
function go(path: string) {
  const r = NextResponse.redirect(new URL(path, base), 303);
  r.headers.set("Cache-Control", "private, no-store");
  r.headers.set("Referrer-Policy", "no-referrer");
  return r;
}
export async function begin(req: Request, p: string) {
  const c = config(p);
  if (!c) return go("/login?error=unavailable");
  const url = new URL(req.url);
  const next = url.searchParams.get("next") || "";
  const dest =
    (next === "/admin" ||
      next === "/dashboard" ||
      next.startsWith("/dashboard?") ||
      /^\/(projects|script-generator)(\/[0-9a-f-]{36})?(\?[\w=&%-]*)?$/i.test(next)) &&
    next.length < 1700
      ? next
      : "/dashboard";
  const verifier = random(),
    state = random();
  await pool.query("delete from seven.oauth_states where expires_at<=now()");
  await pool.query("delete from seven.social_sessions where expires_at<=now()");
  await pool.query(
    "insert into seven.oauth_states(digest,provider,destination) values($1,$2,$3)",
    [hash(state + verifier), p, dest],
  );
  const params = new URLSearchParams({
    client_id: c.client,
    redirect_uri: c.callback,
    response_type: "code",
    scope: p === "apple" ? "email" : "openid email",
    state,
    nonce: hash("nonce" + verifier),
  });
  if (p === "google") {
    params.set("code_challenge", hash(verifier));
    params.set("code_challenge_method", "S256");
    params.set("prompt", "select_account");
  } else params.set("response_mode", "form_post");
  const response = go(c.authorize + "?" + params);
  response.cookies.set(c.cookie, verifier, {
    httpOnly: true,
    secure: true,
    path: "/",
    sameSite: p === "apple" ? "none" : "lax",
    maxAge: 600,
  });
  return response;
}
export async function complete(req: Request, p: string) {
  const c = config(p);
  if (!c) return go("/login?error=unavailable");
  let dest = "/dashboard";
  const fail = (reason = "signin") =>
    go("/login?" + new URLSearchParams({ next: dest, error: reason }));
  try {
    if ((p === "apple") !== (req.method === "POST")) return fail();
    const data =
      req.method === "POST"
        ? await req.formData()
        : new URL(req.url).searchParams;
    const state = data.get("state"),
      code = data.get("code"),
      jar = await cookies(),
      verifier = jar.get(c.cookie)?.value;
    if (typeof state !== "string" || !verifier || state.length !== 43)
      return fail();
    const attempt = await pool.query(
      "delete from seven.oauth_states where digest=$1 and provider=$2 and expires_at>now() returning destination",
      [hash(state + verifier), p],
    );
    if (!attempt.rows[0]) return fail();
    dest = attempt.rows[0].destination;
    jar.set(c.cookie, "", {
      path: "/",
      secure: true,
      httpOnly: true,
      sameSite: "none",
      maxAge: 0,
    });
    if (typeof code !== "string" || !code) return fail("cancelled");
    const form = new URLSearchParams({
      code,
      grant_type: "authorization_code",
      client_id: c.client,
      redirect_uri: c.callback,
      client_secret: await secret(p, c.client),
    });
    if (p === "google") form.set("code_verifier", verifier);
    const r = await fetch(c.token, {
      method: "POST",
      body: form,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(12000),
    });
    if (!r.ok) return fail();
    const { payload } = await jwtVerify((await r.json()).id_token, c.keys, {
      issuer: c.issuer,
      audience: c.client,
      algorithms: ["RS256"],
      requiredClaims: ["iat", "exp", "sub", "nonce"],
      maxTokenAge: "10m",
    });
    if (
      payload.nonce !== hash("nonce" + verifier) ||
      !payload.sub ||
      payload.sub.length > 255 ||
      (payload.azp && payload.azp !== c.client)
    )
      return fail();
    const sub = payload.sub;
    const email =
      typeof payload.email === "string"
        ? payload.email.trim().toLowerCase()
        : "";
    const known = (
      await pool.query(
        `select i.user_id as id,i.email from seven.social_identities i join seven.profiles p on p.id=i.user_id where i.provider=$1 and i.subject=$2 and lower(p.email)=i.email and not p.suspended`,
        [p, sub],
      )
    ).rows[0];
    if (known) {
      if (email && email !== known.email) return fail("different");
      await startSession(p, sub, known.id, known.email, true);
    } else {
      if (
        !email ||
        email.length > 254 ||
        !/^\S+@\S+\.\S+$/.test(email) ||
        (payload.email_verified !== true && payload.email_verified !== "true")
      )
        return fail("email");
      const account = (
        await pool.query(
          "select id,suspended from seven.profiles where lower(email)=$1 limit 2",
          [email],
        )
      ).rows;
      if (account.length > 1 || account[0]?.suspended) return fail();
      let id = account[0]?.id;
      if (!id) {
        if (!(await studioSettings()).registrations) return fail("paused");
        if (!(await allowRequest("register:" + email, 6))) return fail();
        const signup = await getSupabaseAdmin().auth.signUp({
          email,
          password: random() + "a9A!",
        });
        if (
          signup.error ||
          !signup.data.session ||
          signup.data.user?.email?.toLowerCase() !== email
        )
          return fail();
        id = signup.data.user.id;
      }
      const conflict = await pool.query(
        "select 1 from seven.social_identities where provider=$1 and (subject=$2 or user_id=$3)",
        [p, sub, id],
      );
      if (conflict.rows.length) return fail("different");
      await startSession(p, sub, id, email, false);
    }
    jar.delete("owner_check");
    return go(dest);
  } catch {
    return fail();
  }
}
