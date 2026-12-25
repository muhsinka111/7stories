// Showcase films: listing for the site and the import pipeline.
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
import seed from "./showcaseSeed.json";
import staticMedia from "./showcaseStatic.json";
import fallbackFilms from "./showcaseFallback.json";
import { writeFile, readFile as readDisk } from "node:fs/promises";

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
  preview_key: string | null;
  thumb_key: string | null;
  tags: string | null;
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
  sort: number;
  tags: string[];
  // Small jpg poster and a short muted preview clip for cards; the full file is only for the watch page.
  thumb: string;
  preview?: string;
};
const staticSet = new Set<string>(staticMedia as string[]);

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
    name: r.title + " | 7Stories " + r.genre + " film",
    description,
    date: new Date(r.created_at).toISOString().slice(0, 10),
    seconds: r.seconds,
    url: base + path,
    create: "/dashboard?create=video",
    kind: r.kind,
    sourceUrl: r.source_url || undefined,
    sort: r.sort ?? 0,
    portrait: !!(r.width && r.height && r.height > r.width),
    tags: (r.tags || r.genre).split(",").map((t) => t.trim()).filter(Boolean),
    thumb: staticSet.has(r.slug)
      ? "/showcase/" + r.slug + ".jpg"
      : "/api/showcase/" + r.slug + (r.thumb_key ? "/thumb" : "/poster"),
    preview: staticSet.has(r.slug)
      ? "/showcase/" + r.slug + ".mp4"
      : r.preview_key
        ? "/api/showcase/" + r.slug + "/preview"
        : undefined,
  };
}

// Published films, best first.
// A failed or empty database read must never blank the homepage: retry, then use the last good
// list (kept in memory and on disk), then a snapshot of the published films bundled with the site.
type FallbackFilm = { slug: string; title: string; genre: string; description: string; collection: string | null; kind: string; seconds: number; sort: number; tags: string[]; portrait: boolean };
const LAST_GOOD_FILE = join(tmpdir(), "7stories-showcase-last-good.json");
let lastGood: SiteMovie[] | null = null;

function fallbackMovie(f: FallbackFilm): SiteMovie {
  const path = "/movies/" + f.slug;
  const description = f.description || f.title;
  return {
    id: f.slug,
    title: f.title,
    genre: f.genre,
    prompt: description,
    path,
    collection: f.collection ? { title: f.collection, ids: [] } : undefined,
    video: base + "/api/showcase/" + f.slug + "/video",
    poster: base + "/api/showcase/" + f.slug + "/poster",
    name: f.title + " | 7Stories " + f.genre + " film",
    description,
    date: "",
    seconds: f.seconds,
    url: base + path,
    create: "/dashboard?create=video",
    kind: f.kind,
    sort: f.sort,
    portrait: f.portrait,
    tags: f.tags,
    thumb: "/showcase/" + f.slug + ".jpg",
    preview: "/showcase/" + f.slug + ".mp4",
  };
}

async function fallbackList(reason: string): Promise<SiteMovie[]> {
  if (lastGood?.length) {
    console.warn("Showcase films: " + reason + "; showing the last good list (" + lastGood.length + " films)");
    return lastGood;
  }
  try {
    const saved = JSON.parse(await readDisk(LAST_GOOD_FILE, "utf8")) as SiteMovie[];
    if (Array.isArray(saved) && saved.length) {
      lastGood = saved;
      console.warn("Showcase films: " + reason + "; showing the saved list (" + saved.length + " films)");
      return saved;
    }
  } catch {}
  const snap = (fallbackFilms as FallbackFilm[]).map(fallbackMovie);
  console.warn("Showcase films: " + reason + "; showing the bundled snapshot (" + snap.length + " films)");
  return snap;
}

export async function showcaseMovies(): Promise<SiteMovie[]> {
  if (process.env.NEXT_PHASE === "phase-production-build")
    return fallbackList("build time");
  if (!process.env.DATABASE_PRIVATE_URL) return fallbackList("no database configured");
  let reason = "";
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const { rows } = await Promise.race([
        pool.query<ShowcaseRow>(
          "select * from seven.showcase_films where published and status='ready' and coalesce(collection,'') not like 'model:%' order by sort desc, created_at desc limit 500",
        ),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(Error("timeout")), 5000),
        ),
      ]);
      if (rows.length) {
        const list = rows.map(toMovie);
        if (!lastGood || lastGood.length !== list.length || lastGood[0]?.id !== list[0]?.id)
          writeFile(LAST_GOOD_FILE, JSON.stringify(list)).catch(() => {});
        lastGood = list;
        return list;
      }
      reason = "the database returned no published films";
    } catch (e) {
      reason = "database read failed (" + (e instanceof Error ? e.message.slice(0, 120) : "error") + ")";
    }
    if (attempt < 3) await new Promise((r) => setTimeout(r, 400 * attempt));
  }
  return fallbackList(reason);
}
// Sample clips for the landing page's model cards. A sample is a showcase film whose
// collection is "model:" and the model key; the newest ready, published one wins.
export const sampleCollection = (model: string) => "model:" + model;
export type ModelSample = { slug: string; video: string; preview?: string; thumb: string; seconds: number; portrait: boolean };
const sampleFallback: Record<string, string> = {
  seedance26: "a-45-second-story-in-one-shot",
  omni: "the-dor-brothers-showcase-short-1",
};
export async function modelSamples(): Promise<Record<string, ModelSample>> {
  if (process.env.NEXT_PHASE === "phase-production-build" || !process.env.DATABASE_PRIVATE_URL) return {};
  try {
    const { rows } = await Promise.race([
      pool.query<ShowcaseRow>(
        "select * from seven.showcase_films where published and status='ready' and collection like 'model:%' order by created_at desc",
      ),
      new Promise<never>((_, reject) => setTimeout(() => reject(Error("timeout")), 5000)),
    ]);
    const out: Record<string, ModelSample> = {};
    const add = (key: string, r: ShowcaseRow) => {
      const m = toMovie(r);
      out[key] = { slug: r.slug, video: "/api/showcase/" + r.slug + "/video", preview: m.preview, thumb: m.thumb, seconds: r.seconds, portrait: m.portrait };
    };
    for (const r of rows) {
      const key = r.collection!.slice(6);
      if (!out[key]) add(key, r);
    }
    // Models with no maker clip yet borrow a film already on the site.
    const missing = Object.entries(sampleFallback).filter(([key]) => !out[key]);
    if (missing.length) {
      const { rows: films } = await pool.query<ShowcaseRow>(
        "select * from seven.showcase_films where published and status='ready' and slug = any($1)",
        [missing.map(([, slug]) => slug)],
      );
      for (const [key, slug] of missing) {
        const r = films.find((f) => f.slug === slug);
        if (r) add(key, r);
      }
    }
    return out;
  } catch {
    return {};
  }
}

// Films grouped by collection, in display order.
export function byCollection(list: SiteMovie[]) {
  const groups = new Map<string, SiteMovie[]>();
  for (const m of list) {
    const key = m.collection?.title || "More films";
    groups.set(key, [...(groups.get(key) ?? []), m]);
  }
  return [...groups.entries()].map(([title, items]) => ({ title, items }));
}

// Netflix-style rows: one per category, then short cuts and full films.
export const CATEGORIES = ["Action", "Drama", "Sci-Fi", "Fantasy", "Comedy", "Ads"] as const;
const rowTitle: Record<string, string> = { Ads: "Ads & Commercials" };
// Interleave stories so a row doesn't show four cuts of the same film side by side.
function mix(list: SiteMovie[]) {
  const groups = byCollection(list).map((g) => [...g.items]);
  const out: SiteMovie[] = [];
  while (groups.some((g) => g.length))
    for (const g of groups) if (g.length) out.push(g.shift()!);
  return out;
}
// Films marked Trending, newest first, for the "Trending now" row at the top of the home page.
export const trendingFilms = (list: SiteMovie[]) =>
  list.filter((m) => m.tags.includes("Trending")).sort((a, b) => b.sort - a.sort);

export function categoryRows(list: SiteMovie[]) {
  const rows = CATEGORIES.map((c) => ({
    id: c.toLowerCase().replace(/[^a-z]/g, ""),
    title: rowTitle[c] ?? c,
    items: [
      ...list.filter((m) => m.tags.includes(c) && m.tags.includes("Trending")).sort((a, b) => b.sort - a.sort),
      ...mix(list.filter((m) => m.tags.includes(c) && !m.tags.includes("Trending"))),
    ],
  }));
  rows.push({
    id: "shorts",
    title: "Shorts · 10–30s",
    items: mix(list.filter((m) => m.kind !== "full" && m.seconds <= 32)),
  });
  rows.push({
    id: "full",
    title: "Full films",
    items: [...list.filter((m) => m.kind === "full")].sort((a, b) => b.sort - a.sort),
  });
  return rows.filter((r) => r.items.length);
}

// Home page rows with no repeats: every story (a film and its shorter cuts) shows once,
// in the row of its own genre, as the full film or else its longest cut.
// The /movies page keeps every film and cut in categoryRows.
const storyOf = (m: SiteMovie) => m.id.replace(/-short-\d+$/, "");
export function homeRows(list: SiteMovie[]) {
  const stories = new Map<string, SiteMovie>();
  for (const m of list) {
    const key = storyOf(m), best = stories.get(key);
    if (!best || (m.kind === "full" && best.kind !== "full") || (m.kind === best.kind && m.seconds > best.seconds))
      stories.set(key, m);
  }
  const home = (m: SiteMovie) => {
    const genre = m.genre === "Ad & Commercial" ? "Ads" : m.genre;
    return (CATEGORIES as readonly string[]).includes(genre) && m.tags.includes(genre)
      ? genre
      : CATEGORIES.find((c) => m.tags.includes(c));
  };
  const picked = [...stories.values()];
  const order = (a: SiteMovie, b: SiteMovie) =>
    Number(b.tags.includes("Trending")) - Number(a.tags.includes("Trending")) || b.sort - a.sort;
  const rows = CATEGORIES.map((c) => ({
    id: c.toLowerCase().replace(/[^a-z]/g, ""),
    title: rowTitle[c] ?? c,
    items: picked.filter((m) => home(m) === c).sort(order),
  }));
  // A row of one or two films looks empty, so those films share a last "More films" row.
  const full = rows.filter((r) => r.items.length >= 3),
    more = rows.filter((r) => r.items.length < 3).flatMap((r) => r.items).sort(order);
  return more.length ? [...full, { id: "more", title: "More films", items: more }] : full;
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
  const r = await fetch(url, { signal: AbortSignal.timeout(45 * 60000) });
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
  // 640px, 6s, silent, faststart preview for autoplaying cards, and a small jpg poster.
  const preview = out.replace(/\.mp4$/, "-preview.mp4"),
    thumb = out.replace(/\.mp4$/, "-thumb.jpg");
  await run("ffmpeg", [
    "-y", "-loglevel", "error",
    "-ss", String(info.duration > 20 ? Math.round(info.duration * 0.18) : 1),
    "-i", out, "-t", "6", "-an",
    "-vf", "fps=24,scale='if(gt(iw,ih),640,-2)':'if(gt(iw,ih),-2,640)',format=yuv420p",
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "30", "-profile:v", "main",
    "-movflags", "+faststart", preview,
  ]);
  await run("ffmpeg", ["-y", "-loglevel", "error", "-ss", "1", "-i", preview, "-frames:v", "1", "-q:v", "5", thumb]);
  return { ...info, preview, thumb };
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
    const previewKey = "showcase/" + row.slug + "-" + stamp + "-preview.mp4",
      thumbKey = "showcase/" + row.slug + "-" + stamp + "-thumb.jpg";
    await putFile(previewKey, info.preview, "video/mp4");
    await putFile(thumbKey, info.thumb, "image/jpeg");
    await pool.query(
      "update seven.showcase_films set preview_key=$2,thumb_key=$3 where id=$1",
      [id, previewKey, thumbKey],
    );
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
    "delete from seven.showcase_films where id=$1 returning video_key,poster_key,preview_key,thumb_key,slug",
    [id],
  );
  if (!rows.length) return null;
  await Promise.all([
    removeFile(rows[0].video_key).catch(() => {}),
    removeFile(rows[0].poster_key).catch(() => {}),
    removeFile(rows[0].preview_key).catch(() => {}),
    removeFile(rows[0].thumb_key).catch(() => {}),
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
  tags: string[];
  description: string;
  source_url: string;
  media_url: string;
  start: number;
  seconds: number | null;
  kind: string;
  sort: number;
};
// At startup: add the launch catalog once, keep its titles and categories in sync, and resume imports a restart cut short.
export async function startShowcase() {
  if (!process.env.DATABASE_PRIVATE_URL || !storageReady()) return;
  await pool.query(
    "update seven.showcase_films set status='queued' where status in ('downloading','transcoding','uploading')",
  );
  // Earlier sample picks that turned out to be a site teaser or an app screen demo.
  await pool.query(
    "update seven.showcase_films set published=false where slug = any($1)",
    [["magi-2-launch", "muse-video-2-launch", "muse-video-2-story"]],
  );
  for (const s of seed as Seed[]) {
    const { rowCount } = await pool.query(
      "insert into seven.showcase_seeded(slug) values($1) on conflict do nothing",
      [s.slug],
    );
    if (!rowCount) {
      await pool.query(
        "update seven.showcase_films set title=$2,genre=$3,tags=$4,description=$5,collection=$6 where slug=$1",
        [s.slug, s.title, s.genre, s.tags.join(","), s.description, s.collection],
      );
      continue;
    }
    await pool.query(
      "insert into seven.showcase_films(slug,title,genre,description,collection,source_url,media_url,cut_start,cut_seconds,kind,sort,tags,publish_when_ready,status) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,true,'queued') on conflict(slug) do nothing",
      [s.slug, s.title, s.genre, s.description, s.collection, s.source_url, s.media_url, s.start, s.seconds, s.kind, s.sort, s.tags.join(",")],
    );
  }
  // Films the owner made in the studio: copied once from the movie itself.
  for (const f of studioFilms) {
    const { rowCount } = await pool.query(
      "insert into seven.showcase_seeded(slug) values($1) on conflict do nothing",
      [f.slug],
    );
    if (!rowCount) continue;
    await pool.query(
      "insert into seven.showcase_films(slug,title,genre,description,media_url,kind,sort,tags,publish_when_ready,status) values($1,$2,$3,$4,$5,'full',$6,$7,true,'queued') on conflict(slug) do nothing",
      [f.slug, f.title, f.genre, f.description, "movie:" + f.movie, f.sort, f.tags.join(",")],
    );
  }
  const { rows: made } = await pool.query<{ id: string; media_url: string }>(
    "select id,media_url from seven.showcase_films where status='queued' and media_url like 'movie:%'",
  );
  for (const r of made) {
    const { rows: m } = await pool.query(
      "select media from seven.movies where id=$1",
      [r.media_url.slice(6)],
    );
    if (!m[0]?.media) continue;
    const dir = await mkdtemp(join(tmpdir(), "studio-"));
    const file = join(dir, "film.mp4");
    await writeFile(file, m[0].media as Buffer);
    enqueue(r.id, { file });
  }
  const { rows } = await pool.query<ShowcaseRow>(
    "select id,media_url,source_url from seven.showcase_films where status='queued' and (media_url is not null or source_url is not null) and coalesce(media_url,'') not like 'movie:%' order by sort desc",
  );
  for (const r of rows) enqueue(r.id, { link: r.media_url || r.source_url! });
}

// The hero film on the home page; it plays there once its import is ready.
export const heroFilm = "kan-borcu";
const studioFilms = [
  {
    slug: heroFilm,
    movie: "c142c597-a5b8-46ce-b29b-a5be1417f7a1",
    title: "Kan Borcu",
    genre: "Drama",
    tags: ["Drama", "Action", "Trending"],
    description:
      "A rainy night in an abandoned fish warehouse on the Golden Horn. A boss who never raises his voice, an enforcer who never stops smiling and a right-hand man with a secret. A one-minute Turkish crime drama made on 7Stories with HappyWan.",
    sort: 2000,
  },
];
