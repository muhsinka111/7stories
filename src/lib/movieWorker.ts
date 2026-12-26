import { randomUUID } from "node:crypto";
import { pool, frame, append } from "./movies";
import { finish } from "./billing";
import { cents } from "./rates";
import { hfResult, hfSubmit, hfUpload, mayPass, movieClip } from "./higgsfield";

// How long a half-made movie waits for Higgsfield to take its next clip. After
// that the customer gets the money back.
const PATIENCE = 2 * 60 * 60 * 1000;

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
    if (!r?.task) return;
    const settle = (charge: number) => finish(r.owner_id, id, charge);
    const save = (task: string, payload: unknown) =>
      db.query("update seven.renders set task=$1,payload=$2 where id=$3", [
        task,
        payload,
        id,
      ]);
    const stored = async (task: string) =>
      (
        await db.query(
          "select 1 from seven.movies where id=$1 and last_task=$2",
          [id, task],
        )
      ).rowCount;
    let p = r.payload;
    const price = Math.min(r.held, cents(p.spent + p.motion));
    // Ordered before movies moved to Higgsfield, so it can't be collected any more.
    if (!r.task.startsWith("hf:")) {
      await settle(0);
      return;
    }
    if (p.jobs) {
      // Shots render together; join each finished one in order.
      let jobs: string[] = p.jobs;
      while (jobs.length) {
        const [task, ...rest] = jobs;
        const done = await hfResult(task);
        if (done.failed) {
          await settle(0);
          return;
        }
        if (!done.url) return;
        const first = p.parts.length === p.lengths.length;
        if (!(await stored(task)))
          await append(id, first ? undefined : id, done.url, p.parts[0], task);
        jobs = rest;
        p = { ...p, jobs: rest, parts: p.parts.slice(1) };
        if (rest.length) await save(rest[0], p);
      }
      await settle(price);
      return;
    }
    // `next` is the order for the following clip. It is saved before it is sent, so
    // after a restart the same order goes out again and is never billed twice.
    if (!p.next) {
      const done = await hfResult(r.task);
      if (done.failed) {
        await settle(0);
        return;
      }
      if (!done.url) return;
      const [length, ...parts] = p.parts;
      if (!(await stored(r.task)))
        await append(id, p.previous, done.url, length, r.task);
      if (!parts.length) {
        await settle(price);
        return;
      }
      p = {
        ...p,
        parts,
        prompts: p.prompts.slice(1),
        previous: id,
        next: {
          order: randomUUID(),
          frame: await hfUpload(await frame(id)),
          since: Date.now(),
        },
      };
      await save(r.task, p);
    }
    let task: string;
    try {
      task = await hfSubmit(
        movieClip(p.model, {
          prompt:
            "Continue the action from the last frame. Advance the story without repeating the opening. " +
            p.prompts[0],
          duration: p.parts[0],
          resolution: p.resolution,
          aspect: p.aspect,
          first: p.next.frame,
        }),
        p.next.order,
        1,
      );
    } catch (e) {
      // Busy or out of balance: the order goes out again on the next round.
      if (mayPass(e) && Date.now() - p.next.since < PATIENCE) throw e;
      await settle(0);
      return;
    }
    await save(task, { ...p, next: undefined });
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
      await advance(row.id).catch((e) =>
        console.warn(
          "Movie processing delayed",
          row.id,
          String(e?.message ?? e).slice(0, 120),
        ),
      );
    await pool.query(
      "select seven.finish_render(owner_id,id,0) from seven.renders where cost is null and created_at<now()-interval '23 hours' or (cost is null and task is null and created_at<now()-interval '30 minutes')",
    );
  } finally {
    running = false;
  }
}
