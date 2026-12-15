import { NextResponse } from "next/server";
import { studioSettings, isOwner } from "@/lib/owner";
import { allowRequest, getSupabaseAdmin } from "@/lib/supabase";
import { setSessionCookie } from "@/lib/session";

export async function POST(request: Request) {
  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const email = String(body?.email ?? "")
    .trim()
    .toLowerCase();
  const password = String(body?.password ?? "");
  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    email.length > 254 ||
    password.length > 256 ||
    password.length < 8
  ) {
    return NextResponse.json(
      { error: "email and password (min 8 chars) required" },
      { status: 400 },
    );
  }

  if (!isOwner(email) && !(await studioSettings()).registrations)
    return NextResponse.json(
      { error: "New accounts are paused." },
      { status: 403 },
    );
  if (!(await allowRequest("register:" + email, 6)))
    return NextResponse.json(
      { error: "Please try again later." },
      { status: 429 },
    );
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  // signUp may return a session immediately, or only after email confirmation.
  if (data.session) {
    await setSessionCookie(data.session.access_token, data.session.expires_in);
  }
  return NextResponse.json({
    ok: true,
    user: data.user,
    needsConfirmation: !data.session,
  });
}
