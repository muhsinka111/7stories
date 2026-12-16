import { cookies } from "next/headers";

export const SESSION_COOKIE = "sb_session";
export const REFRESH_COOKIE = "sb_refresh";
export const REMEMBER_COOKIE = "sb_remember";
export const REMEMBER_SECONDS = 60 * 60 * 24 * 30;

/** Read the session access token from the request cookie. */
export async function getSessionToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(SESSION_COOKIE)?.value ?? null;
}

/** Set the session cookie (httpOnly). */
export async function setSessionCookie(
  token: string,
  maxAgeSec = REMEMBER_SECONDS,
) {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: maxAgeSec,
  });
}

/**
 * Store an email/password session. With "remember me" the cookies last 30 days
 * and the access token is refreshed automatically; without it they are session
 * cookies that end when the browser closes.
 */
export async function setLoginSession(
  session: { access_token: string; refresh_token: string },
  remember: boolean,
) {
  const store = await cookies();
  const base = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    ...(remember ? { maxAge: REMEMBER_SECONDS } : {}),
  };
  store.set(SESSION_COOKIE, session.access_token, base);
  store.set(REFRESH_COOKIE, session.refresh_token, base);
  store.set(REMEMBER_COOKIE, remember ? "1" : "0", base);
}

/** Clear the session cookie. */
export async function clearSessionCookie() {
  const store = await cookies();
  store.delete("owner_check");
  for (const name of [SESSION_COOKIE, REFRESH_COOKIE, REMEMBER_COOKIE])
    store.set(name, "", { httpOnly: true, path: "/", maxAge: 0 });
}
