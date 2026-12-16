// HappyWan showcase films: listing for the site and the import pipeline.
import { promisify } from "node:util";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdtemp, mkdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { pool } from "./movies";
import type { Movie } from "./moviesCatalog";
import { base } from "./site";
import { putFile, removeFile, storageReady } from "./storage";
import seed from "./happywanSeed.json";

const run = promisify(execFile);

export type ShowcaseRow = {
  id: string;
  slug: string;
  title: string;
  genre: string;
  prompt: string;
  description: string;
  collection: string | null;
  source_url: string | null;
  media_url: string | null;
  video_key: string | null;
  poster_key: string | null;
  seconds: number;
  width: number | null;
  height: number | null;
  size_bytes: string | null;
  status: string;
  error: string | null;
  published: boolean;
  kind: string;
  sort: number;
  cut_start: string;
  cut_seconds: string | null;
  created_at: string;
};
export type SiteMovie = Omit<Movie, "collection"> & {
  collection?: { title: string; ids: string[] };
  kind: string;
  sourceUrl?: string;
  portrait: boolean;
};

export const slugify = (title: string) =>
  title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70) || "film";

export async function uniqueSlug(title: string) {
  const root = slugify(title);
  for (let i = 1; i < 200; i++) {
    const slug = i === 1 ? root : root + "-" + i;
    const { rowCount } = await pool.query(
      "select 1 from seven.showcase_films where slug=$1",
      [slug],
    );
    if (!rowCount) return slug;
  }
  throw Error("No free slug");
}

function toMovie(r: ShowcaseRow): SiteMovie {
  const path = "/movies/" + r.slug;
  const description = r.description || r.title;
  return {
    id: r.slug,
    title: r.title,
    genre: r.genre,
    prompt: r.prompt || description,
    path,
    collection: r.collection ? { title: r.collection, ids: [] } : undefined,
    video: base + "/api/showcase/" + r.slug + "/video",
    poster: base + "/api/showcase/" + r.slug + "/poster",
    name: r.title + " | HappyWan " + r.genre + " Film",
    description,
    date: new Date(r.created_at).toISOString().slice(0, 10),
    seconds: r.seconds,
    url: base + path,
    create: "/dashboard?create=video",
    kind: r.kind,
    sourceUrl: r.source_url || undefined,
    portrait: !!(r.width && r.height && r.height > r.width),
  };
}

// Published films, best first. Empty when the database is unreachable (e.g. at build time).
export async function showcaseMovies(): Promise<SiteMovie[]> {
  if (
    !process.env.DATABASE_PRIVATE_URL ||
    process.env.NEXT_PHASE === "phase-production-build"
  )
    return [];
  try {
    const { rows } = await Promise.race([
      pool.query<ShowcaseRow>(
        "select * from seven.showcase_films where published and status='ready' order by sort desc, created_at desc limit 500",
      ),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(Error("timeout")), 5000),
      ),
    ]);
    return rows.map(toMovie);
  } catch {
    return [];
  }
}
// Films grouped by collection, in display order.
export function byCollection(list: SiteMovie[]) {
  const groups = new Map<string, SiteMovie[]>();
  for (const m of list) {
    const key = m.collection?.title || "More HappyWan films";
    groups.set(key, [...(groups.get(key) ?? []), m]);
  }
  return [...groups.entries()].map(([title, items]) => ({ title, items }));
}

// ---------- import pipeline ----------

function syndicationToken(id: string) {
  return ((Number(id) / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, "");
}
type Variant = { bitrate?: number; content_type?: string; url: string };
// Resolve an X post link (or a direct https .mp4 link) to the best mp4 up to 1080p.
export async function resolveVideo(link: string) {
  const url = new URL(link);
  if (url.protocol !== "https:") throw Error("Use an https link");
  if (/\.mp4$/i.test(url.pathname)) return url.toString();
  const id = url.pathname.match(/\/status(?:es)?\/(\d+)/)?.[1];
  if (!id || !/(^|\.)(x|twitter)\.com$/.test(url.hostname))
    throw Error("Paste an X post link or a direct .mp4 link");
  let data: { mediaDetails?: { video_info?: { variants?: Variant[] } }[] } | undefined;
  for (const token of [syndicationToken(id), "4"]) {
    const r = await fetch(
      "https://cdn.syndication.twimg.com/tweet-result?id=" + id + "&lang=en&token=" + token,
      { signal: AbortSignal.timeout(20000) },
    );
    if (r.ok) {
      data = await r.json().catch(() => undefined);
      if (data?.mediaDetails) break;
    }
  }
  const variants = (data?.mediaDetails ?? [])
    .flatMap((m) => m.video_info?.variants ?? [])
    .filter((v) => v.content_type === "video/mp4" && v.url);
  if (!variants.length) throw Error("No video found in that post");
  const height = (v: Variant) => {
    const m = v.url.match(/\/(\d+)x(\d+)\//);
    return m ? Math.min(Number(m[1]), Number(m[2])) : 0;
  };
  const fit = variants.filter((v) => height(v) <= 1080);
  return (fit.length ? fit : variants).sort(
    (a, b) => (b.bitrate ?? 0) - (a.bitrate ?? 0),
  )[0].url;
}

const cacheDir = join(tmpdir(), "showcase-cache");
// Downloads a source once per batch; cuts from the same post reuse it.
async function cached(url: string) {
  await mkdir(cacheDir, { recursive: true });
  const path = join(cacheDir, createHash("sha1").update(url).digest("hex") + ".mp4");
  if (await stat(path).then((s) => s.size > 0, () => false)) return path;
  const r = await fetch(url, { signal: AbortSignal.timeout(15 * 60000) });
  if (!r.ok || !r.body) throw Error("Video download failed (" + r.status + ")");
  if (Number(r.headers.get("content-length") || 0) > 3 * 1024 ** 3)
    throw Error("Video is too large");
  const part = path + ".part";
  await pipeline(
    Readable.fromWeb(r.body as import("node:stream/web").ReadableStream),
    createWriteStream(part),
  );
  await run("mv", [part, path]);
  return path;
}

async function probe(path: string) {
  const { stdout } = await run("ffprobe", [
    "-v", "error", "-select_streams", "v:0",
    "-show_entries", "stream=width,height:format=duration",
    "-of", "json", path,
  ]);
  const j = JSON.parse(stdout);
  return {
    duration: Number(j.format?.duration) || 0,
    width: Number(j.streams?.[0]?.width) || null,
    height: Number(j.streams?.[0]?.height) || null,
  };
}

// 1080p H.264/AAC around 5 Mbps with +faststart, optionally one cut, plus a .webp poster.
export async function transcode(
  src: string,
  out: string,
  poster: string,
  start = 0,
  length?: number | null,
) {
  const fade = length && length > 2;
  const vf = [
    "scale='if(gte(iw,ih),min(1920,iw),-2)':'if(gte(iw,ih),-2,min(1920,ih))'",
    "format=yuv420p",
    ...(fade ? ["fade=t=in:st=0:d=0.3", "fade=t=out:st=" + (length - 0.5) + ":d=0.5"] : []),
  ].join(",");
  await run(
    "ffmpeg",
    [
      "-y", "-loglevel", "error",
      ...(start > 0 ? ["-ss", String(start)] : []),
      "-i", src,
      ...(length ? ["-t", String(length)] : []),
      "-map", "0:v:0", "-map", "0:a:0?",
      "-vf", vf,
      ...(fade ? ["-af", "afade=t=in:st=0:d=0.3,afade=t=out:st=" + (length - 0.5) + ":d=0.5"] : []),
      "-c:v", "libx264", "-preset", "veryfast", "-profile:v", "high",
      "-b:v", "5M", "-maxrate", "6M", "-bufsize", "12M",
      "-c:a", "aac", "-b:a", "160k", "-ac", "2",
      "-movflags", "+faststart", out,
    ],
    { maxBuffer: 16 * 1024 * 1024 },
  );
  const info = await probe(out);
  await run("ffmpeg", [
    "-y", "-loglevel", "error",
    "-ss", String(Math.min(Math.max(info.duration * 0.3, 1), 20)),
    "-i", out, "-frames:v", "1",
    "-vf", "scale='min(1280,iw)':-2",
    "-c:v", "libwebp", "-quality", "80", poster,
  ]);
  return info;
}

let queue: Promise<unknown> = Promise.resolve(),
  pending = 0;
// Runs one import at a time in the background; the row's status tracks progress.
export function enqueue(id: string, source: { link?: string; file?: string }) {
  pending++;
  queue = queue
    .then(() => importFilm(id, source))
    .catch(() => {})
    .finally(async () => {
      if (--pending === 0) await rm(cacheDir, { recursive: true, force: true });
    });
}

async function importFilm(id: string, source: { link?: string; file?: string }) {
  const dir = await mkdtemp(join(tmpdir(), "showcase-"));
  const step = (s: string) =>
    pool.query(
      "update seven.showcase_films set status=$2,updated_at=now() where id=$1",
      [id, s],
    );
  try {
    const { rows } = await pool.query<ShowcaseRow>(
      "select * from seven.showcase_films where id=$1",
      [id],
    );
    if (!rows.length) return;
    const row = rows[0];
    let src = source.file;
    if (!src) {
      await step("downloading");
      src = await cached(await resolveVideo(source.link!));
    }
    await step("transcoding");
    const out = join(dir, "film.mp4"),
      poster = join(dir, "poster.webp");
    const info = await transcode(
      src, out, poster,
      Number(row.cut_start) || 0,
      row.cut_seconds ? Number(row.cut_seconds) : null,
    );
    await step("uploading");
    const stamp = Date.now().toString(36);
    const videoKey = "showcase/" + row.slug + "-" + stamp + ".mp4",
      posterKey = "showcase/" + row.slug + "-" + stamp + ".webp";
    const size = await putFile(videoKey, out, "video/mp4");
    await putFile(posterKey, poster, "image/webp");
    await pool.query(
      "update seven.showcase_films set status='ready',error=null,video_key=$2,poster_key=$3,video_url=$4,poster_url=$5,seconds=$6,width=$7,height=$8,size_bytes=$9,published=publish_when_ready,updated_at=now() where id=$1",
      [
        id, videoKey, posterKey,
        "/api/showcase/" + row.slug + "/video",
        "/api/showcase/" + row.slug + "/poster",
        Math.round(info.duration), info.width, info.height, size,
      ],
    );
  } catch (e) {
    const message = e instanceof Error ? e.message : "Import failed";
    console.error("Showcase import failed:", message.slice(0, 300));
    await pool
      .query(
        "update seven.showcase_films set status='failed',error=$2,updated_at=now() where id=$1",
        [id, message.slice(0, 500)],
      )
      .catch(() => {});
  } finally {
    await rm(dir, { recursive: true, force: true });
    if (source.file) await rm(source.file, { force: true }).catch(() => {});
  }
}

export async function deleteFilm(id: string) {
  const { rows } = await pool.query<ShowcaseRow>(
    "delete from seven.showcase_films where id=$1 returning video_key,poster_key,slug",
    [id],
  );
  if (!rows.length) return null;
  await Promise.all([
    removeFile(rows[0].video_key).catch(() => {}),
    removeFile(rows[0].poster_key).catch(() => {}),
  ]);
  return rows[0].slug;
}

// Retry a failed import, or resume one a restart interrupted.
export async function retryFilm(id: string) {
  const { rows } = await pool.query<ShowcaseRow>(
    "update seven.showcase_films set status='queued',error=null,updated_at=now() where id=$1 returning *",
    [id],
  );
  if (!rows.length) return false;
  const r = rows[0];
  if (!r.media_url && !r.source_url) return false;
  enqueue(id, { link: r.media_url || r.source_url! });
  return true;
}

type Seed = {
  slug: string;
  title: string;
  genre: string;
  collection: string;
  description: string;
  source_url: string;
  media_url: string;
  start: number;
  seconds: number | null;
  kind: string;
  sort: number;
};
// At startup: add the HappyWan launch catalog once, and resume imports a restart cut short.
export async function startShowcase() {
  if (!process.env.DATABASE_PRIVATE_URL || !storageReady()) return;
  await pool.query(
    "update seven.showcase_films set status='queued' where status in ('downloading','transcoding','uploading')",
  );
  for (const s of seed as Seed[]) {
    const { rowCount } = await pool.query(
      "insert into seven.showcase_seeded(slug) values($1) on conflict do nothing",
      [s.slug],
    );
    if (!rowCount) continue;
    await pool.query(
      "insert into seven.showcase_films(slug,title,genre,description,collection,source_url,media_url,cut_start,cut_seconds,kind,sort,publish_when_ready,status) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,true,'queued') on conflict(slug) do nothing",
      [s.slug, s.title, s.genre, s.description, s.collection, s.source_url, s.media_url, s.start, s.seconds, s.kind, s.sort],
    );
  }
  const { rows } = await pool.query<ShowcaseRow>(
    "select id,media_url,source_url from seven.showcase_films where status='queued' and (media_url is not null or source_url is not null) order by sort desc",
  );
  for (const r of rows) enqueue(r.id, { link: r.media_url || r.source_url! });
}
