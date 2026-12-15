import { pool } from "@/lib/movies";
import { getSessionToken } from "@/lib/session";
import { getVerifiedUser } from "@/lib/supabase";
export async function GET(req: Request) {
  const u = await getVerifiedUser(await getSessionToken());
  if (!u) return new Response(null, { status: 401 });
  const id = new URL(req.url).searchParams.get("id");
  if (!id || !/^[-a-f0-9]{36}$/i.test(id))
    return new Response(null, { status: 400 });
  const scene = new URL(req.url).searchParams.get("scene");
  if (scene !== null) {
    if (!/^\d{1,3}$/.test(scene)) return new Response(null, { status: 400 });
    const { rows } = await pool.query(
      "select previews->>($3::int) as image from seven.movies join seven.renders using(id) where id=$1 and owner_id=$2 and (cost is null or cost>0)",
      [id, u.id, Number(scene)],
    );
    if (!rows[0]?.image) return new Response(null, { status: 404 });
    return new Response(new Uint8Array(Buffer.from(rows[0].image, "base64")), {
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "private, no-store",
      },
    });
  }
  const { rows } = await pool.query(
    // While a movie renders, its owner can watch the scenes finished so far.
    "select octet_length(m.media) as n from seven.movies m join seven.renders r using(id) where m.id=$1 and owner_id=$2 and (cost is null or cost>0)",
    [id, u.id],
  );
  if (!rows.length) return new Response(null, { status: 404 });
  const n = rows[0].n,
    range = req.headers.get("range")?.match(/^bytes=(\d+)-(\d*)$/),
    a = range ? Number(range[1]) : 0,
    b = range?.[2] ? Math.min(n - 1, Number(range[2])) : n - 1;
  if (a > b) return new Response(null, { status: 416 });
  const result = await pool.query(
    "select substring(media from $2::int for $3::int) as data from seven.movies where id=$1",
    [id, a + 1, b - a + 1],
  );
  return new Response(result.rows[0].data, {
    status: range ? 206 : 200,
    headers: {
      "Content-Type": "video/mp4",
      ...(new URL(req.url).searchParams.has("download")
        ? {
            "Content-Disposition":
              "attachment; filename=7Stories-" + id + ".mp4",
          }
        : {}),
      "Content-Length": String(b - a + 1),
      "Cache-Control": "private, no-store",
      "Accept-Ranges": "bytes",
      ...(range ? { "Content-Range": "bytes " + a + "-" + b + "/" + n } : {}),
    },
  });
}
