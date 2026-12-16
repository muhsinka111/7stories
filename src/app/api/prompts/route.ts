import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { pool } from "@/lib/movies";
import { getVerifiedUser } from "@/lib/supabase";
import { getSessionToken } from "@/lib/session";
import {
  IDEA_MAX,
  REFINE_MAX,
  cleanSettings,
  scriptText,
  writePrompt,
  type PromptResult,
  type Scene,
} from "@/lib/promptAgent";
import { planFilm } from "@/lib/filmPlanner";
import { cleanProjectSettings, sessionPrice } from "@/lib/projects";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const GUEST_PER_DAY = 20;
const USER_PER_DAY = 100;
const SAVED_MAX = 200;

async function viewer() {
  try {
    return await getVerifiedUser(await getSessionToken());
  } catch {
    return null;
  }
}
const fail = (error: string, status: number, message?: string) =>
  NextResponse.json({ error, message: message ?? error }, { status });

async function allowDaily(bucket: string, ceiling: number) {
  try {
    const { rows } = await pool.query("select seven.allow_daily($1,$2) as ok", [bucket, ceiling]);
    return rows[0]?.ok !== false;
  } catch {
    return true; // never block the free tool because the counter is unavailable
  }
}

// GET /api/prompts — who is signed in, and their saved prompts.
export async function GET() {
  const user = await viewer();
  if (!user) return NextResponse.json({ signedIn: false, prompts: [] });
  const { rows } = await pool
    .query(
      "select id,title,logline,script,prompt,idea,settings,created_at from seven.saved_prompts where owner_id=$1 order by created_at desc limit $2",
      [user.id, SAVED_MAX],
    )
    .catch(() => ({ rows: [] }));
  return NextResponse.json({ signedIn: true, prompts: rows });
}

// POST /api/prompts — {action:"generate", idea, settings, previous?, instruction?} or {action:"save", ...prompt}
export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return fail("invalid_json", 400);
  }
  if (JSON.stringify(body).length > 60000) return fail("too_large", 413, "That is too long.");
  const user = await viewer();

  if (body.action === "save") {
    const prompt = typeof body.prompt === "string" ? body.prompt.trim().slice(0, 12000) : "";
    if (!prompt) return fail("prompt_required", 400);
    const title = (typeof body.title === "string" && body.title.trim().slice(0, 120)) || "Untitled movie";
    const logline = typeof body.logline === "string" ? body.logline.slice(0, 600) : "";
    const script = typeof body.script === "string" ? body.script.slice(0, 20000) : "";
    const idea = typeof body.idea === "string" ? body.idea.slice(0, IDEA_MAX) : "";
    const settings = cleanSettings(body.settings as Record<string, unknown>);
    if (!user) return NextResponse.json({ signedIn: false, saved: false });
    const { rows: count } = await pool.query("select count(*)::int as n from seven.saved_prompts where owner_id=$1", [user.id]);
    if (count[0].n >= SAVED_MAX) return fail("limit", 409, "You have " + SAVED_MAX + " saved prompts. Delete some to save more.");
    const { rows } = await pool.query(
      "insert into seven.saved_prompts(owner_id,title,logline,script,prompt,idea,settings) values($1,$2,$3,$4,$5,$6,$7) returning id,created_at",
      [user.id, title, logline, script, prompt, idea, JSON.stringify(settings)],
    );
    return NextResponse.json({ signedIn: true, saved: true, id: rows[0].id });
  }

  if (body.action === "plan") {
    const idea = typeof body.idea === "string" ? body.idea.trim().slice(0, IDEA_MAX) : "";
    if (idea.length < 3) return fail("idea_required", 400, "Describe your film idea in a few words.");
    const st = cleanSettings(body.settings as Record<string, unknown>);
    const minutes = Math.max(1, Math.min(60, Number(body.minutes) || 10));
    const sessions = body.sessions ? Math.max(1, Math.min(6, Math.round(Number(body.sessions)) || 1)) : undefined;
    const ip = (request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown").split(",")[0].trim();
    const ipKey = createHash("sha256").update(ip).digest("hex").slice(0, 24);
    const ok = user
      ? (await allowDaily("filmplan:u:" + user.id, 30)) && (await allowDaily("filmplan:ip:" + ipKey, 90))
      : await allowDaily("filmplan:ip:" + ipKey, 5);
    if (!ok)
      return fail("rate_limited", 429, user
        ? "You have planned today's maximum number of films. Please try again tomorrow."
        : "You have used today's 5 free film plans. Sign in for more, or try again tomorrow.");
    try {
      const plan = await planFilm({ idea, totalMinutes: minutes, sessions, genre: st.genre, style: st.style, aspect: st.aspect, language: st.language });
      const seconds = plan.sessions.reduce((n, x) => n + x.duration, 0);
      const prices: Record<string, number> = {};
      for (const res of ["480p", "720p", "1080p"])
        prices[res] = plan.sessions.reduce((n, x) => n + sessionPrice(cleanProjectSettings({ resolution: res }), x.duration), 0);
      return NextResponse.json({ ...plan, idea, settings: st, seconds, prices, signedIn: !!user });
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      return fail("generation_failed", 502, code === "not_configured" ? "The film planner is not available right now." : "The film planner could not finish. Please try again.");
    }
  }

  const idea = typeof body.idea === "string" ? body.idea.trim().slice(0, IDEA_MAX) : "";
  if (idea.length < 3) return fail("idea_required", 400, "Describe your movie idea in a few words.");
  const instruction = typeof body.instruction === "string" ? body.instruction.trim().slice(0, REFINE_MAX) : "";
  const settings = cleanSettings(body.settings as Record<string, unknown>);
  const ip = (request.headers.get("x-forwarded-for") || request.headers.get("x-real-ip") || "unknown").split(",")[0].trim();
  const ipKey = createHash("sha256").update(ip).digest("hex").slice(0, 24);
  const ok = user
    ? (await allowDaily("promptgen:u:" + user.id, USER_PER_DAY)) && (await allowDaily("promptgen:ip:" + ipKey, USER_PER_DAY * 3))
    : await allowDaily("promptgen:ip:" + ipKey, GUEST_PER_DAY);
  if (!ok)
    return fail("rate_limited", 429, user
      ? "You have used today's free prompt generations. Please try again tomorrow."
      : "You have used today's " + GUEST_PER_DAY + " free prompt generations. Sign in for more, or try again tomorrow.");

  const prev = body.previous as Partial<PromptResult> | undefined;
  try {
    const result = await writePrompt({
      idea,
      settings,
      previous: prev && typeof prev === "object" ? prev : undefined,
      instruction: instruction || (prev ? "Write a fresh, different version." : undefined),
    });
    const script = scriptText(result.scenes as Scene[]);
    let savedId: string | null = null;
    if (user) {
      savedId = await pool
        .query(
          "insert into seven.saved_prompts(owner_id,title,logline,script,prompt,idea,settings) values($1,$2,$3,$4,$5,$6,$7) returning id",
          [user.id, result.title, result.logline, script, result.prompt, idea, JSON.stringify(settings)],
        )
        .then((r) => r.rows[0].id, () => null);
    }
    return NextResponse.json({ ...result, script, signedIn: !!user, savedId });
  } catch (e) {
    const code = e instanceof Error ? e.message : "";
    return fail("generation_failed", 502, code === "not_configured" ? "The prompt generator is not available right now." : "The prompt generator could not finish. Please try again.");
  }
}

// DELETE /api/prompts?id=...
export async function DELETE(request: Request) {
  const user = await viewer();
  if (!user) return fail("unauthorized", 401);
  const id = new URL(request.url).searchParams.get("id") || "";
  if (!/^[0-9a-f-]{36}$/.test(id)) return fail("bad_id", 400);
  await pool.query("delete from seven.saved_prompts where id=$1 and owner_id=$2", [id, user.id]);
  return NextResponse.json({ ok: true });
}
