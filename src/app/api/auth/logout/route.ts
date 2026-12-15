import { NextResponse } from "next/server";
import { pool } from "@/lib/movies";
import { hash, isSocial } from "@/lib/socialSession";
import { getSessionToken, clearSessionCookie } from "@/lib/session";

export async function POST() {
  const token = await getSessionToken();
  if (isSocial(token))
    await pool.query("delete from seven.social_sessions where digest=$1", [
      hash(token),
    ]);
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
