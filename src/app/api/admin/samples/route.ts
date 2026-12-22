import { writeFile, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { revalidatePath } from "next/cache";
import { owner } from "@/lib/owner";
import { pool } from "@/lib/movies";
import { storageReady } from "@/lib/storage";
import { videoModels } from "@/lib/rates";
import { enqueue, uniqueSlug, sampleCollection } from "@/lib/showcase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const fail = (error: string, status = 400) => Response.json({ error }, { status });
async function guard(req: Request, write = true) {
  if (
    write &&
    (req.headers.get("x-studio-action") !== "owner" ||
      req.headers.get("sec-fetch-site") === "cross-site")
  )
    return null;
  return owner();
}

// The owner's finished movies, newest first, to pick a landing-page sample from.
export async function GET(req: Request) {
  const user = await guard(req, false);
  if (!user) return fail("Verify owner access again.", 403);
  const { rows } = await pool.query(
    "select r.id,r.created_at,payload->>'model' as model,(payload->>'total')::int as seconds,payload->>'resolution' as resolution,payload->'story'->>'title' as title from seven.renders r join seven.movies m using(id) where r.owner_id=$1 and r.cost>0 order by r.created_at desc limit 80",
    [user.id],
  );
  return Response.json({ movies: rows }, { headers: { "Cache-Control": "private, no-store" } });
}

// Make one of the owner's finished movies the sample for its model: { id }.
export async function POST(req: Request) {
  const user = await guard(req);
  if (!user) return fail("Verify owner access again.", 403);
  if (!storageReady()) return fail("Storage is not configured.", 503);
  const b = await req.json().catch(() => null);
  if (typeof b?.id !== "string" || !/^[-a-f0-9]{36}$/i.test(b.id)) return fail("Choose a movie.");
  const { rows } = await pool.query(
    "select payload->>'model' as model,payload->>'resolution' as resolution,m.media from seven.renders r join seven.movies m using(id) where r.id=$1 and r.owner_id=$2 and r.cost>0",
    [b.id, user.id],
  );
  const movie = rows[0];
  if (!movie) return fail("That movie is not finished or not yours.", 404);
  const model = movie.model as string;
  if (!Object.hasOwn(videoModels, model)) return fail("That movie's model is no longer offered.");
  const dir = await mkdtemp(join(tmpdir(), "sample-"));
  const file = join(dir, "sample.mp4");
  await writeFile(file, movie.media as Buffer);
  const label = videoModels[model].label;
  const slug = await uniqueSlug(label + " sample");
  const { rows: made } = await pool.query(
    "insert into seven.showcase_films(slug,title,genre,description,collection,kind,publish_when_ready,status) values($1,$2,'Model sample',$3,$4,'short',true,'queued') returning id,slug",
    [slug, label + " sample", "Made with " + label + " at " + movie.resolution + " on 7Stories.", sampleCollection(model)],
  );
  enqueue(made[0].id, { file });
  try {
    revalidatePath("/");
  } catch {}
  return Response.json({ ok: true, ...made[0], model });
}
