import { NextResponse } from "next/server";
import { pool } from "@/lib/movies";
import { fail, viewer } from "@/lib/projectApi";
import { MAX_SESSIONS, clampDuration, cleanProjectSettings } from "@/lib/projects";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

// GET /api/projects — my film projects with session counts and runtime.
export async function GET() {
  const user = await viewer();
  if (!user) return fail("Sign in to see your projects.", 401);
  const { rows } = await pool.query(
    "select p.id,p.title,p.logline,p.updated_at,count(s.id)::int as sessions,coalesce(sum(s.duration),0)::int as seconds,count(s.id) filter (where s.status='done')::int as done,coalesce(sum(s.duration) filter (where s.status='done'),0)::int as done_seconds,count(s.id) filter (where s.status in ('queued','starting','rendering'))::int as working from seven.projects p left join seven.project_sessions s on s.project_id=p.id where p.owner_id=$1 group by p.id order by p.updated_at desc limit 100",
    [user.id],
  );
  return NextResponse.json({ projects: rows }, { headers: { "Cache-Control": "private, no-store" } });
}

// POST /api/projects — create a project, optionally from a film plan.
export async function POST(request: Request) {
  const user = await viewer();
  if (!user) return fail("Sign in to save projects.", 401);
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return fail("Invalid request.", 400);
  }
  if (JSON.stringify(body).length > 150000) return fail("That project is too large.", 413);
  const { rows: count } = await pool.query("select count(*)::int as n from seven.projects where owner_id=$1", [user.id]);
  if (count[0].n >= 100) return fail("You have 100 projects. Delete some to make more.", 409);
  const sessions = (Array.isArray(body.sessions) ? body.sessions : []).slice(0, MAX_SESSIONS) as Record<string, unknown>[];
  const bible = body.bible && typeof body.bible === "object" ? body.bible : {};
  const settings = cleanProjectSettings(body.settings as Record<string, string>);
  const { rows } = await pool.query(
    "insert into seven.projects(owner_id,title,logline,idea,bible,settings) values($1,$2,$3,$4,$5,$6) returning id",
    [user.id, str(body.title, 120) || "Untitled film", str(body.logline, 600), str(body.idea, 1500), JSON.stringify(bible).slice(0, 20000), JSON.stringify(settings)],
  );
  const id = rows[0].id;
  for (const [i, s] of sessions.entries())
    await pool.query(
      "insert into seven.project_sessions(project_id,owner_id,position,title,synopsis,prompt,duration) values($1,$2,$3,$4,$5,$6,$7)",
      [id, user.id, i + 1, str(s.title, 120) || "Session " + (i + 1), str(s.synopsis, 1200), str(s.prompt, 12000), clampDuration(s.duration)],
    );
  return NextResponse.json({ id });
}
