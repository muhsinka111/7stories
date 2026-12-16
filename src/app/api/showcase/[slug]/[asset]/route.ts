import { pool } from "@/lib/movies";
import { getObject, signedUrl } from "@/lib/storage";
import { owner } from "@/lib/owner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ slug: string; asset: string }> };
const column: Record<string, string> = {
  video: "video_key",
  poster: "poster_key",
  preview: "preview_key",
  thumb: "thumb_key",
};
// Full films go to a short-lived signed bucket URL (the bucket serves byte ranges).
// Posters, thumbnails and preview clips are small, so they stream from this origin with byte-range support.
export async function GET(req: Request, ctx: Ctx) {
  const { slug, asset } = await ctx.params;
  if (!column[asset] || !/^[a-z0-9-]{1,80}$/.test(slug))
    return new Response("Not found", { status: 404 });
  const row = await pool
    .query(
      "select video_key,poster_key,preview_key,thumb_key,published from seven.showcase_films where slug=$1 and status='ready'",
      [slug],
    )
    .then((r) => r.rows[0], () => undefined);
  const key: string | undefined = row?.[column[asset]] || (asset === "thumb" ? row?.poster_key : undefined);
  if (!row || !key || (!row.published && !(await owner())))
    return new Response("Not found", { status: 404 });
  const cache = row.published ? "public, max-age=86400" : "private, no-store";
  if (asset === "video") {
    const url = await signedUrl(key, 6 * 3600);
    return new Response(null, {
      status: 302,
      headers: { Location: url, "Cache-Control": row.published ? "public, max-age=600" : "private, no-store" },
    });
  }
  try {
    const range = req.headers.get("range");
    const o = await getObject(key, range);
    const headers: Record<string, string> = {
      "Content-Type": o.ContentType || "application/octet-stream",
      "Cache-Control": cache,
      "Accept-Ranges": "bytes",
    };
    if (o.ContentLength != null) headers["Content-Length"] = String(o.ContentLength);
    if (o.ContentRange) headers["Content-Range"] = o.ContentRange;
    return new Response(o.Body!.transformToWebStream(), {
      status: o.ContentRange ? 206 : 200,
      headers,
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
