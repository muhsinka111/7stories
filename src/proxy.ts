import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseAdmin, hasSupabase } from "@/lib/supabase";
import {
  SESSION_COOKIE,
  REFRESH_COOKIE,
  REMEMBER_COOKIE,
  REMEMBER_SECONDS,
} from "@/lib/session";

type Session = { access_token: string; refresh_token: string };
type Entry = { at: number; result: Promise<Session | null | "invalid"> };
const store = globalThis as unknown as { sevenRefresh?: Map<string, Entry> };
const recent = (store.sevenRefresh ??= new Map<string, Entry>());

/** Seconds until a JWT expires, or -1 when it cannot be read. */
function secondsLeft(token: string | undefined) {
  try {
    const part = token?.split(".")[1];
    if (!part) return -1;
    const json = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/")));
    return typeof json.exp === "number" ? json.exp - Date.now() / 1000 : -1;
  } catch {
    return -1;
  }
}

// Refresh tokens rotate, so parallel requests carrying the same token share
// one refresh and reuse its result for a short time.
function refreshOnce(refresh: string) {
  const now = Date.now();
  for (const [k, v] of recent) if (now - v.at > 60_000) recent.delete(k);
  const hit = recent.get(refresh);
  if (hit) return hit.result;
  const result = (async (): Promise<Session | null | "invalid"> => {
    try {
      const { data, error } = await getSupabaseAdmin().auth.refreshSession({
        refresh_token: refresh,
      });
      if (data?.session) return data.session;
      const status = (error as { status?: number } | null)?.status;
      return status && status >= 400 && status < 500 ? "invalid" : null;
    } catch {
      return null;
    }
  })();
  recent.set(refresh, { at: now, result });
  result.then((r) => {
    if (r === null) recent.delete(refresh);
  });
  return result;
}

// Keep email/password sessions alive: refresh the access token shortly before
// it expires, using the stored refresh token.
export async function proxy(request: NextRequest) {
  const refresh = request.cookies.get(REFRESH_COOKIE)?.value;
  const access = request.cookies.get(SESSION_COOKIE)?.value;
  if (!refresh || !hasSupabase() || access?.startsWith("social_"))
    return NextResponse.next();
  if (access && secondsLeft(access) > 120) return NextResponse.next();

  const session = await refreshOnce(refresh);
  if (session === "invalid") {
    // The refresh token is no longer valid: sign out cleanly.
    const res = NextResponse.next();
    for (const name of [SESSION_COOKIE, REFRESH_COOKIE, REMEMBER_COOKIE])
      res.cookies.set(name, "", { path: "/", maxAge: 0 });
    return res;
  }
  if (!session) return NextResponse.next();

  // Pass the fresh token to this request and save it in the browser.
  request.cookies.set(SESSION_COOKIE, session.access_token);
  request.cookies.set(REFRESH_COOKIE, session.refresh_token);
  const res = NextResponse.next({ request: { headers: request.headers } });
  const remember = request.cookies.get(REMEMBER_COOKIE)?.value !== "0";
  const base = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    ...(remember ? { maxAge: REMEMBER_SECONDS } : {}),
  };
  res.cookies.set(SESSION_COOKIE, session.access_token, base);
  res.cookies.set(REFRESH_COOKIE, session.refresh_token, base);
  res.cookies.set(REMEMBER_COOKIE, remember ? "1" : "0", base);
  return res;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|showcase/|favicon|logo|.*\\.(?:png|jpg|jpeg|svg|webp|mp4|ico|css|js|woff2?)$).*)",
  ],
};
