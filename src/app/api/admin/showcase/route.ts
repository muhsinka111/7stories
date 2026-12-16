import { createWriteStream } from "node:fs";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { revalidatePath } from "next/cache";
import { owner } from "@/lib/owner";
import { pool } from "@/lib/movies";
import { storageReady } from "@/lib/storage";
import { enqueue, uniqueSlug, deleteFilm, retryFilm, type ShowcaseRow } from "@/lib/showcase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const fail = (error: string, status = 400) =>
  Response.json({ error }, { status });
const text = (v: unknown, max: number) =>
  typeof v === "string" ? v.trim().slice(0, max) : "";
function fresh(slug?: string) {
  try {
    revalidatePath("/");
    revalidatePath("/movies");
    if (slug) revalidatePath("/movies/" + slug);
  } catch {}
}
async function guard(req: Request, write = true) {
  if (
    write &&
    (req.headers.get("x-studio-action") !== "owner" ||
      req.headers.get("sec-fetch-site") === "cross-site")
  )
    return null;
  return owner();
}
type Meta = {
  title: string;
  genre: string;
  description: string;
  prompt: string;
  collection: string;
  publish: boolean;
  link?: string;
};
function meta(b: Record<string, unknown> | null): Meta | null {
  const title = text(b?.title, 120);
  if (!title) return null;
  return {
    title,
    genre: text(b?.genre, 40) || "Featured",
    description: text(b?.description, 600),
    prompt: text(b?.prompt, 1200),
    collection: text(b?.collection, 80),
    publish: b?.publish !== false,
    link: text(b?.link, 500) || undefined,
  };
}
async function create(m: Meta, source: string | null) {
  const slug = await uniqueSlug(m.title);
  const { rows } = await pool.query(
    "insert into seven.showcase_films(slug,title,genre,description,prompt,collection,source_url,publish_when_ready,status) values($1,$2,$3,$4,$5,nullif($6,''),$7,$8,'queued') returning id,slug",
    [slug, m.title, m.genre, m.description, m.prompt, m.collection, source, m.publish],
  );
  return rows[0] as { id: string; slug: string };
}

export async function GET(req: Request) {
  if (!(await guard(req, false))) return fail("Verify owner access again.", 403);
  const { rows } = await pool.query<ShowcaseRow>(
    "select id,slug,title,genre,description,prompt,collection,source_url,kind,seconds,width,height,size_bytes,status,error,published,created_at from seven.showcase_films order by sort desc, created_at desc",
  );
  return Response.json(
    { films: rows, storage: storageReady() },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

// Import from a link: JSON body { title, genre, description, prompt, collection, publish, link }.
export async function POST(req: Request) {
  if (!(await guard(req))) return fail("Verify owner access again.", 403);
  if (!storageReady()) return fail("Storage is not configured.", 503);
  const m = meta(await req.json().catch(() => null));
  if (!m) return fail("Add a title.");
  if (!m.link) return fail("Paste an X post link or a .mp4 link.");
  try {
    new URL(m.link);
  } catch {
    return fail("That link is not valid.");
  }
  const row = await create(m, m.link);
  enqueue(row.id, { link: m.link });
  return Response.json({ ok: true, ...row });
}

// Upload a file: raw video body, details as JSON in the "meta" query parameter.
export async function PUT(req: Request) {
  if (!(await guard(req))) return fail("Verify owner access again.", 403);
  if (!storageReady()) return fail("Storage is not configured.", 503);
  let parsed: Record<string, unknown> | null = null;
  try {
    parsed = JSON.parse(new URL(req.url).searchParams.get("meta") || "null");
  } catch {}
  const m = meta(parsed);
  if (!m) return fail("Add a title.");
  if (!req.body) return fail("Choose a video file.");
  const dir = await mkdtemp(join(tmpdir(), "upload-"));
  const file = join(dir, "upload.bin");
  await pipeline(
    Readable.fromWeb(req.body as import("node:stream/web").ReadableStream),
    createWriteStream(file),
  );
  const row = await create(m, null);
  enqueue(row.id, { file });
  return Response.json({ ok: true, ...row });
}

// Publish or unpublish: { id, published }.
export async function PATCH(req: Request) {
  if (!(await guard(req))) return fail("Verify owner access again.", 403);
  const b = await req.json().catch(() => null);
  if (typeof b?.id === "string" && b.retry === true)
    return (await retryFilm(b.id))
      ? Response.json({ ok: true })
      : fail("This film cannot be retried. Delete it and add it again.");
  if (typeof b?.id !== "string" || typeof b.published !== "boolean")
    return fail("Invalid request.");
  const { rows } = await pool.query(
    "update seven.showcase_films set published=$2,publish_when_ready=$2,updated_at=now() where id=$1 returning slug",
    [b.id, b.published],
  );
  if (!rows.length) return fail("Not found.", 404);
  fresh(rows[0].slug);
  return Response.json({ ok: true });
}

export async function DELETE(req: Request) {
  if (!(await guard(req))) return fail("Verify owner access again.", 403);
  const id = new URL(req.url).searchParams.get("id") || "";
  if (!/^[-a-f0-9]{36}$/.test(id)) return fail("Invalid request.");
  const slug = await deleteFilm(id);
  if (!slug) return fail("Not found.", 404);
  fresh(slug);
  return Response.json({ ok: true });
}
