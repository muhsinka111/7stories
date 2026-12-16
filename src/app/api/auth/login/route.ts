import { NextResponse } from "next/server";
import { pool } from "@/lib/movies";
import { allowRequest, getSupabaseAdmin } from "@/lib/supabase";
import { setLoginSession } from "@/lib/session";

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
  const remember = body?.remember !== false;

  if (!email || email.length > 254 || !password || password.length > 256)
    return NextResponse.json(
      { error: "Enter your email and password." },
      { status: 400 },
    );
  if (!(await allowRequest("login:" + email, 30)))
    return NextResponse.json(
      { error: "Please try again later." },
      { status: 429 },
    );
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 401 });
  }
  const result = await pool.query(
    "select suspended from seven.profiles where id=$1",
    [data.user.id],
  );
  if (result.rows[0]?.suspended !== false)
    return NextResponse.json(
      { error: "Account access is paused. Contact info@7stories.com." },
      { status: 403 },
    );
  await setLoginSession(data.session, remember);
  return NextResponse.json({ ok: true, user: data.user });
}
