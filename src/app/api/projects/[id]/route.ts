import { NextResponse } from "next/server";
import { pool } from "@/lib/movies";
import { balanceCents, fail, loadProject, renumber, viewer } from "@/lib/projectApi";
import { MAX_SESSIONS, clampDuration, cleanProjectSettings, sessionPrice, type ProjectSettings } from "@/lib/projects";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
function mergeSettings(cur: ProjectSettings, next: Record<string, string>): ProjectSettings {
  const { speed, videoModel: _ignored, ...rest } = next ?? {};
  void _ignored;
  return { ...cur, ...rest, ...(speed ? { videoModel: speed === "pro" ? "happywan-prime" : "happywan" } : {}) } as ProjectSettings;
}
const ACTIVE = ["queued", "starting", "rendering"];

export async function GET(_req: Request, ctx: Ctx) {
  const user = await viewer();
  if (!user) return fail("Sign in to see this project.", 401);
  const data = await loadProject(user.id, (await ctx.params).id);
  if (!data) return fail("No such project.", 404);
  return NextResponse.json({ project: data.project, sessions: data.sessions, balance: await balanceCents(user.id) }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const user = await viewer();
  if (!user) return fail("Sign in first.", 401);
  const id = (await ctx.params).id;
  const data = await loadProject(user.id, id);
  if (!data) return fail("No such project.", 404);
  if (data.sessions.some((s) => ["starting", "rendering"].includes(s.status)))
    return fail("Wait for the sessions that are rendering to finish, then delete the project.", 409);
  await pool.query("delete from seven.projects where id=$1 and owner_id=$2", [id, user.id]);
  return NextResponse.json({ ok: true });
}

// PATCH /api/projects/:id — edit, add, reorder, delete, queue or cancel sessions.
export async function PATCH(request: Request, ctx: Ctx) {
  const user = await viewer();
  if (!user) return fail("Sign in first.", 401);
  const id = (await ctx.params).id;
  const data = await loadProject(user.id, id);
  if (!data) return fail("No such project.", 404);
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return fail("Invalid request.", 400);
  }
  if (JSON.stringify(body).length > 60000) return fail("That is too long.", 413);
  const { sessions } = data;
  const busy = sessions.some((s) => ["starting", "rendering"].includes(s.status));
  const find = (sid: unknown) => sessions.find((s) => s.id === sid);

  if (body.title !== undefined || body.logline !== undefined)
    await pool.query("update seven.projects set title=coalesce($3,title),logline=coalesce($4,logline),updated_at=now() where id=$1 and owner_id=$2", [
      id, user.id, body.title !== undefined ? str(body.title, 120) || "Untitled film" : null, body.logline !== undefined ? str(body.logline, 600) : null,
    ]);

  if (body.settings) {
    if (busy || sessions.some((s) => s.status === "queued")) return fail("Change quality and frame before you start rendering.", 409);
    await pool.query("update seven.projects set settings=$3,updated_at=now() where id=$1 and owner_id=$2", [id, user.id, JSON.stringify(cleanProjectSettings(mergeSettings(data.settings, body.settings as Record<string, string>)))]);
  }

  if (body.add) {
    if (sessions.length >= MAX_SESSIONS) return fail("A film has up to " + MAX_SESSIONS + " sessions.", 409);
    const a = body.add as Record<string, unknown>;
    await pool.query("insert into seven.project_sessions(project_id,owner_id,position,title,synopsis,prompt,duration) values($1,$2,$3,$4,$5,$6,$7)", [
      id, user.id, sessions.length + 1, str(a.title, 120) || "Session " + (sessions.length + 1), str(a.synopsis, 1200), str(a.prompt, 12000), clampDuration(a.duration ?? 60),
    ]);
  }

  if (body.session) {
    const e = body.session as Record<string, unknown>;
    const s = find(e.id);
    if (!s) return fail("No such session.", 404);
    if (ACTIVE.includes(s.status)) return fail("This session is rendering. Edit it when it finishes.", 409);
    await pool.query("update seven.project_sessions set title=coalesce($2,title),prompt=coalesce($3,prompt),duration=coalesce($4,duration),synopsis=coalesce($5,synopsis),updated_at=now() where id=$1", [
      s.id,
      e.title !== undefined ? str(e.title, 120) : null,
      e.prompt !== undefined ? str(e.prompt, 12000) : null,
      e.duration !== undefined ? clampDuration(e.duration) : null,
      e.synopsis !== undefined ? str(e.synopsis, 1200) : null,
    ]);
  }

  if (body.remove) {
    const s = find(body.remove);
    if (!s) return fail("No such session.", 404);
    if (["starting", "rendering"].includes(s.status)) return fail("This session is rendering. Delete it when it finishes.", 409);
    await pool.query("delete from seven.project_sessions where id=$1 and project_id=$2", [s.id, id]);
    await renumber(id);
  }

  if (Array.isArray(body.order)) {
    const order = body.order as string[];
    if (order.length !== sessions.length || !sessions.every((s) => order.includes(s.id))) return fail("Reorder every session.", 400);
    for (const [i, sid] of order.entries())
      await pool.query("update seven.project_sessions set position=$3 where id=$1 and project_id=$2", [sid, id, i + 1]);
    await renumber(id);
  }

  if (body.cancel) {
    // Stops sessions that have not started; rendering sessions finish (and are charged) normally.
    await pool.query("update seven.project_sessions set status='draft',error=null,updated_at=now() where project_id=$1 and status in ('queued','blocked')", [id]);
  }

  if (body.run) {
    // run: "all" (every session not done or rendering) or one session id (also regenerates a finished one).
    const targets = body.run === "all"
      ? sessions.filter((s) => ["draft", "failed", "blocked"].includes(s.status))
      : sessions.filter((s) => s.id === body.run && !ACTIVE.includes(s.status));
    if (!targets.length) return fail(body.run === "all" ? "Every session is already made or rendering." : "This session is already rendering.", 409);
    if (targets.some((s) => !s.prompt.trim())) return fail("Write a prompt for every session first.", 400);
    let need = 0;
    try {
      const settings = (await loadProject(user.id, id))!.settings;
      for (const s of targets) need += sessionPrice(settings, s.duration);
    } catch {
      return fail("Unsupported quality or length.", 400);
    }
    const balance = await balanceCents(user.id);
    if (need > balance) return fail("You need " + (need / 100).toFixed(2) + " USD of balance for this and have " + (balance / 100).toFixed(2) + " USD. Add minutes, then try again.", 402, { need, balance });
    for (const s of targets)
      await pool.query("update seven.project_sessions set status='queued',attempts=0,error=null,next_at=now(),updated_at=now() where id=$1 and status not in ('queued','starting','rendering')", [s.id]);
    await pool.query("update seven.projects set updated_at=now() where id=$1", [id]);
    void import("@/lib/projects").then((m) => m.runProjectWorker()).catch(() => {});
  }

  const fresh = await loadProject(user.id, id);
  return NextResponse.json({ project: fresh!.project, sessions: fresh!.sessions, balance: await balanceCents(user.id) }, { headers: { "Cache-Control": "private, no-store" } });
}
