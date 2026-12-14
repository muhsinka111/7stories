import { pool } from "@/lib/movies";
import { getSessionToken } from "@/lib/session";
import { getUserFromToken } from "@/lib/supabase";
import { films } from "@/lib/films";

export async function GET() {
  const u = await getUserFromToken(await getSessionToken());
  if (!u) return Response.json({ guest: true });
  const { rows } = await pool.query(
    "select film from seven.bookmarks where user_id=$1",
    [u.id],
  );
  return Response.json(
    { ids: rows.map((r) => r.film) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
export async function POST(req: Request) {
  const u = await getUserFromToken(await getSessionToken());
  if (!u) return new Response(null, { status: 401 });
  const data = await req.json().catch(() => null);
  if (typeof data?.saved !== "boolean" || !films.some((f) => f[0] === data.id))
    return new Response(null, { status: 400 });
  await pool.query(
    data.saved
      ? "insert into seven.bookmarks(user_id,film) values($1,$2) on conflict do nothing"
      : "delete from seven.bookmarks where user_id=$1 and film=$2",
    [u.id, data.id],
  );
  return new Response(null, { status: 204 });
}
