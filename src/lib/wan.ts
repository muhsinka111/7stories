import { pool, frame, append } from "./movies";
import { finish } from "./billing";
import { cents } from "./rates";
import { falResult } from "./fal";
// Codes Alibaba returns when the HappyWan account itself can't render
// (unpaid bill, service not bought, key revoked). Retrying won't help.
const ACCOUNT = new Set([
  "Arrearage",
  "AccessDenied.Unpurchased",
  "InvalidApiKey",
]);
let down = 0,
  up = 0;
export const WAN_DOWN =
  "HappyWan is unavailable right now. Nothing was charged. Please try again a little later.";
function seen(code: unknown) {
  if (typeof code === "string" && ACCOUNT.has(code)) {
    down = Date.now() + 120000;
    up = 0;
    return true;
  }
  return false;
}
// Fast check before a render starts, so people aren't left waiting on the
// writer only to fail at the video step.
export async function wanReady() {
  const now = Date.now();
  if (now < down) return false;
  if (now < up) return true;
  try {
    const r = await fetch(
      "https://ws-hwxfyyrhwhl5207c.ap-southeast-1.maas.aliyuncs.com/api/v1/tasks/" +
        crypto.randomUUID(),
      {
        signal: AbortSignal.timeout(5000),
        cache: "no-store",
        redirect: "error",
        headers: { Authorization: "Bearer " + process.env.DASHSCOPE_API_KEY },
      },
    );
    const code = r.ok ? "" : (await r.json().catch(() => ({}))).code;
    if (seen(code)) return false;
  } catch {
    // Network trouble isn't proof the account is down; let the render try.
  }
  up = now + 60000;
  return true;
}
export async function wan(path: string, body?: unknown) {
  const r = await fetch(
    "https://ws-hwxfyyrhwhl5207c.ap-southeast-1.maas.aliyuncs.com/api/v1/" +
      path,
    {
      signal: AbortSignal.timeout(90000),
      method: body ? "POST" : "GET",
      cache: "no-store",
      redirect: "error",
      headers: {
        Authorization: "Bearer " + process.env.DASHSCOPE_API_KEY,
        "Content-Type": "application/json",
        ...(body ? { "X-DashScope-Async": "enable" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    },
  );
  if (!r.ok) {
    const code = (await r.json().catch(() => ({}))).code;
    console.warn("Wan request failed", r.status, code);
    throw Error(seen(code) ? "wan_account" : "Wan unavailable");
  }
  down = 0;
  up = Date.now() + 60000;
  return (await r.json()).output;
}

export async function advance(id: string) {
  const db = await pool.connect();
  let locked = false;
  try {
    locked = (
      await db.query("select pg_try_advisory_lock(hashtext($1)) as ok", [id])
    ).rows[0].ok;
    if (!locked) return;
    const {
      rows: [r],
    } = await db.query(
      "select * from seven.renders where id=$1 and cost is null",
      [id],
    );
    if (!r) return;
    // A crash during submission leaves the provider outcome ambiguous. Never submit it twice.
    if (r.payload.submitting) {
      await finish(r.owner_id, id, 0);
      return;
    }
    if (r.payload.provider === "fal") {
      // Shots render together; join each finished one in order.
      let p = r.payload;
      let jobs: { task: string; status: string; response: string }[] =
        p.jobs ?? [{ task: r.task, status: p.status, response: p.response }];
      while (jobs.length) {
        const [job, ...rest] = jobs;
        const done = await falResult(job);
        if (done.failed) {
          await finish(r.owner_id, id, 0);
          return;
        }
        if (!done.url) return;
        const stored = await db.query(
          "select 1 from seven.movies where id=$1 and last_task=$2",
          [id, job.task],
        );
        const first = p.parts.length === p.lengths.length;
        if (!stored.rowCount)
          await append(id, first ? undefined : id, done.url, p.parts[0], job.task);
        jobs = rest;
        p = { ...p, jobs: rest, parts: p.parts.slice(1) };
        if (rest.length)
          await db.query(
            "update seven.renders set task=$1,payload=$2 where id=$3",
            [rest[0].task, p, id],
          );
      }
      await finish(r.owner_id, id, Math.min(r.held, cents(p.spent + p.motion)));
      return;
    }
    const result = await wan("tasks/" + encodeURIComponent(r.task));
    if (["FAILED", "CANCELED", "UNKNOWN"].includes(result.task_status)) {
      await finish(r.owner_id, id, 0);
      return;
    }
    if (!result.video_url) return;
    const p = r.payload;
    const [length, ...parts] = p.parts;
    const stored = await db.query(
      "select 1 from seven.movies where id=$1 and last_task=$2",
      [id, r.task],
    );
    if (!stored.rowCount)
      await append(id, p.previous, result.video_url, length, r.task);
    if (parts.length) {
      const url = await frame(id);
      await db.query("update seven.renders set payload=$2 where id=$1", [
        id,
        { ...p, submitting: true },
      ]);
      const job = await wan("services/aigc/video-generation/video-synthesis", {
        model: p.model,
        input: {
          prompt:
            "Continue the action from the last frame. Advance the story without repeating the opening. " +
            p.prompts[1],
          media: [{ type: "first_frame", url }],
        },
        parameters: {
          duration: parts[0],
          ratio: "adaptive",
          resolution: p.resolution.toUpperCase(),
          audio: true,
        },
      });
      if (!job.task_id) throw Error("No continuation task");
      await db.query(
        "update seven.renders set task=$1,payload=$2 where id=$3",
        [
          job.task_id,
          { ...p, prompts: p.prompts.slice(1), parts, previous: id },
          id,
        ],
      );
    } else
      await finish(r.owner_id, id, Math.min(r.held, cents(p.spent + p.motion)));
  } finally {
    if (locked) await db.query("select pg_advisory_unlock(hashtext($1))", [id]);
    db.release();
  }
}
let running = false;
export async function tick() {
  if (running) return;
  running = true;
  try {
    const { rows } = await pool.query(
      "select id from seven.renders where cost is null and task is not null order by random() limit 10",
    );
    for (const row of rows)
      await advance(row.id).catch(() =>
        console.warn("Movie processing delayed", row.id),
      );
    await pool.query(
      "select seven.finish_render(owner_id,id,0) from seven.renders where cost is null and created_at<now()-interval '23 hours' or (cost is null and task is null and created_at<now()-interval '30 minutes')",
    );
  } finally {
    running = false;
  }
}
