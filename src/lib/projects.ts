// Film projects: up to 6 sessions (parts) of up to 10 minutes each, so up to 60 minutes per film.
// Each session is one normal studio render (seven.renders), priced, held and settled exactly
// like a movie made in the studio. A background worker starts queued sessions a few at a time.
import type { Pool } from "pg";
import { quote, splitTime, offered, videoModels } from "./rates";
import { storyboard } from "./astra";

export const MAX_SESSIONS = 6;
export const SESSION_MAX_SECONDS = 600;
export const SESSION_MIN_SECONDS = 2;
export const MAX_ATTEMPTS = 3;
// Sessions rendering at once, per person and across the site (each session renders its takes in order).
export const PER_USER = Number(process.env.PROJECT_USER_CONCURRENCY) || 2;
export const GLOBAL = Number(process.env.PROJECT_GLOBAL_CONCURRENCY) || 6;

export type ProjectSettings = { videoModel: string; resolution: string; aspect: string; language: string; style: string };
export type Bible = { characters?: { name: string; description: string }[]; look?: string; style?: string; setting?: string; tone?: string };
export type SessionRow = {
  id: string;
  project_id: string;
  owner_id: string;
  position: number;
  title: string;
  synopsis: string;
  prompt: string;
  duration: number;
  status: string;
  render_id: string | null;
  attempts: number;
  error: string | null;
};

export function cleanProjectSettings(s: Partial<ProjectSettings> | undefined): ProjectSettings {
  const model = s?.videoModel && Object.hasOwn(videoModels, s.videoModel) && offered(s.videoModel) ? s.videoModel : "happywan";
  return {
    videoModel: model,
    resolution: ["480p", "720p", "1080p"].includes(s?.resolution || "") ? s!.resolution! : "720p",
    aspect: ["16:9", "9:16", "1:1", "4:3"].includes(s?.aspect || "") ? s!.aspect! : "16:9",
    language: typeof s?.language === "string" ? s.language.slice(0, 40) : "English",
    style: typeof s?.style === "string" ? s.style.slice(0, 80) : "",
  };
}
export const clampDuration = (n: unknown) => {
  const d = Math.round(Number(n));
  return Number.isFinite(d) ? Math.max(SESSION_MIN_SECONDS, Math.min(SESSION_MAX_SECONDS, d)) : 60;
};

// Price of one session in cents, using the studio's own minutes logic.
export function sessionPrice(settings: ProjectSettings, duration: number) {
  return quote({ assetMode: "video", model: "direct", videoModel: settings.videoModel, resolution: settings.resolution, duration }).max;
}

// The continuity block sent with every take, so characters and look stay the same across sessions.
export function continuity(bible: Bible, settings: ProjectSettings) {
  const cast = (bible.characters ?? [])
    .slice(0, 8)
    .map((c) => c.name + ": " + c.description)
    .join("; ");
  return [
    cast && "Recurring characters (keep their faces, ages, hair and wardrobe identical): " + cast,
    bible.setting && "World: " + bible.setting,
    (bible.look || settings.style) && "Look: " + [bible.look, settings.style].filter(Boolean).join(", "),
    "No on-screen text, subtitles, logos or watermarks.",
  ]
    .filter(Boolean)
    .join("\n")
    .slice(0, 1800);
}

// Builds the render payload the existing movie worker (movieWorker.ts advance) already knows how to finish.
export function renderPlan(s: Pick<SessionRow, "prompt" | "duration" | "title">, projectTitle: string, bible: Bible, settings: ProjectSettings) {
  const parts = splitTime(s.duration);
  const shots = storyboard(s.prompt, s.duration);
  const look = continuity(bible, settings);
  const prompts = shots.map((shot) => [look, settings.language && settings.language !== "English" ? "Dialogue language: " + settings.language : "", shot.body].filter(Boolean).join("\n").slice(0, 20000));
  return {
    parts,
    prompts,
    story: { title: projectTitle + " · " + (s.title || "Session"), hook: s.prompt.slice(0, 180), sections: shots, cta: "", assets: [] as unknown[] },
  };
}

export type Deps = {
  pool: Pick<Pool, "query">;
  reserve: (uid: string, amount: number) => Promise<string | null>;
  finish: (uid: string, rid: string, charge: number) => Promise<number>;
  // Orders a clip and returns its task.
  submit: (clip: { model: string; prompt: string; duration: number; resolution: string; aspect: string }) => Promise<string>;
};

const backoff = (attempts: number) => Math.min(30, 2 ** attempts) + " minutes";

// Starts one claimed session: hold its price, submit the first take, record the render.
async function start(deps: Deps, s: SessionRow) {
  const { rows } = await deps.pool.query("select title,bible,settings from seven.projects where id=$1", [s.project_id]);
  if (!rows.length) return;
  const settings = cleanProjectSettings(rows[0].settings);
  const price = quote({ assetMode: "video", model: "direct", videoModel: settings.videoModel, resolution: settings.resolution, duration: s.duration });
  const rid = await deps.reserve(s.owner_id, price.max);
  if (!rid) {
    await deps.pool.query(
      "update seven.project_sessions set status='blocked',error=$2,updated_at=now() where id=$1",
      [s.id, "Not enough balance for this session. Add minutes, then resume."],
    );
    return;
  }
  // Link the hold first, so a crash can never leave money held without a session pointing at it.
  await deps.pool.query("update seven.project_sessions set render_id=$2,updated_at=now() where id=$1", [s.id, rid]);
  try {
    const plan = renderPlan(s, rows[0].title, rows[0].bible ?? {}, settings);
    const task = await deps.submit({
      model: settings.videoModel,
      prompt: plan.prompts[0],
      duration: plan.parts[0],
      resolution: settings.resolution,
      aspect: settings.aspect,
    });
    await deps.pool.query("update seven.renders set task=$2,payload=$3 where id=$1 and owner_id=$4", [
      rid,
      task,
      JSON.stringify({
        story: plan.story,
        spent: 0,
        motion: price.motion,
        model: settings.videoModel,
        aspect: settings.aspect,
        resolution: settings.resolution,
        parts: plan.parts,
        lengths: plan.parts,
        previous: null,
        total: s.duration,
        prompts: plan.prompts,
        project: s.project_id,
        session: s.id,
      }),
      s.owner_id,
    ]);
    await deps.pool.query("update seven.project_sessions set status='rendering',error=null,updated_at=now() where id=$1", [s.id]);
  } catch (e) {
    // Nothing was made: release the hold and try again later.
    await deps.finish(s.owner_id, rid, 0).catch(() => {});
    await retryLater(deps, s, "The studio was busy. Retrying shortly.");
    console.warn("Project session start failed", s.id, e instanceof Error ? e.message.slice(0, 120) : "");
  }
}

async function retryLater(deps: Deps, s: SessionRow, message: string) {
  const attempts = s.attempts + 1;
  if (attempts >= MAX_ATTEMPTS)
    await deps.pool.query(
      "update seven.project_sessions set status='failed',attempts=$2,error=$3,render_id=null,updated_at=now() where id=$1",
      [s.id, attempts, "This session failed " + attempts + " times. Nothing was charged for the failed tries. Edit the prompt or try again."],
    );
  else
    await deps.pool.query(
      "update seven.project_sessions set status='queued',attempts=$2,error=$3,render_id=null,next_at=now()+$4::interval,updated_at=now() where id=$1",
      [s.id, attempts, message, backoff(attempts)],
    );
}

// One pass of the project worker. Safe to run repeatedly and from several replicas (claims are atomic).
export async function projectTick(deps: Deps) {
  // 1. Settle sessions whose render finished.
  const { rows: active } = await deps.pool.query(
    "select s.*,r.cost as render_cost,r.task as render_task,r.created_at as render_created from seven.project_sessions s left join seven.renders r on r.id=s.render_id where s.status in ('starting','rendering')",
  );
  for (const s of active) {
    if (!s.render_id) {
      // Claimed but never reserved (e.g. a restart). Put it back.
      await deps.pool.query(
        "update seven.project_sessions set status='queued',updated_at=now() where id=$1 and status='starting' and render_id is null and updated_at<now()-interval '10 minutes'",
        [s.id],
      );
      continue;
    }
    if (s.render_cost === null || s.render_cost === undefined) continue; // still rendering
    if (Number(s.render_cost) > 0)
      await deps.pool.query("update seven.project_sessions set status='done',error=null,updated_at=now() where id=$1", [s.id]);
    else await retryLater(deps, s, "The render did not finish. Nothing was charged. Retrying.");
  }
  // 2. Start queued sessions within the per-person and site-wide limits.
  const { rows: busy } = await deps.pool.query(
    "select owner_id,count(*)::int as n from seven.project_sessions where status in ('starting','rendering') group by owner_id",
  );
  const running = new Map<string, number>(busy.map((b: { owner_id: string; n: number }) => [b.owner_id, b.n]));
  let total = [...running.values()].reduce((a, n) => a + n, 0);
  if (total >= GLOBAL) return;
  const { rows: queued } = await deps.pool.query(
    "select s.* from seven.project_sessions s join seven.projects p on p.id=s.project_id where s.status='queued' and s.next_at<=now() order by p.updated_at, s.position limit 100",
  );
  for (const s of queued as SessionRow[]) {
    if (total >= GLOBAL) break;
    if ((running.get(s.owner_id) ?? 0) >= PER_USER) continue;
    const claimed = await deps.pool.query(
      "update seven.project_sessions set status='starting',updated_at=now() where id=$1 and status='queued' returning id",
      [s.id],
    );
    if (!claimed.rowCount) continue;
    running.set(s.owner_id, (running.get(s.owner_id) ?? 0) + 1);
    total++;
    await start(deps, s);
  }
}

let ticking = false;
export async function runProjectWorker() {
  if (ticking) return;
  ticking = true;
  try {
    const { pool } = await import("./movies");
    const { reserve, finish } = await import("./billing");
    const { hfSubmit, movieClip } = await import("./higgsfield");
    const db = await pool.connect();
    try {
      // One worker pass at a time across replicas.
      const lock = await db.query("select pg_try_advisory_lock(700077) as ok");
      if (!lock.rows[0].ok) return;
      try {
        await projectTick({ pool, reserve, finish, submit: (clip) => hfSubmit(movieClip(clip.model, clip)) });
      } finally {
        await db.query("select pg_advisory_unlock(700077)");
      }
    } finally {
      db.release();
    }
  } finally {
    ticking = false;
  }
}
