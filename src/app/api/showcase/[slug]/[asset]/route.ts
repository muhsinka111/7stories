import { pool } from "@/lib/movies";
import { signedUrl } from "@/lib/storage";
import { owner } from "@/lib/owner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ slug: string; asset: string }> };
// Sends the browser to a short-lived signed URL; the bucket serves byte ranges itself.
export async function GET(_req: Request, ctx: Ctx) {
  const { slug, asset } = await ctx.params;
  if (!["video", "poster"].includes(asset) || !/^[a-z0-9-]{1,80}$/.test(slug))
    return new Response("Not found", { status: 404 });
  const row = await pool
    .query(
      "select video_key,poster_key,published from seven.showcase_films where slug=$1 and status='ready'",
      [slug],
    )
    .then((r) => r.rows[0], () => undefined);
  if (!row || (!row.published && !(await owner())))
    return new Response("Not found", { status: 404 });
  const url = await signedUrl(asset === "video" ? row.video_key : row.poster_key, 6 * 3600);
  return new Response(null, {
    status: 302,
    headers: {
      Location: url,
      "Cache-Control": row.published ? "public, max-age=600" : "private, no-store",
    },
  });
}
