// Shared helpers for the film project API routes.
import { NextResponse } from "next/server";
import { pool } from "./movies";
import { getVerifiedUser } from "./supabase";
import { getSessionToken } from "./session";
import { cleanProjectSettings, sessionPrice, type ProjectSettings } from "./projects";

export const fail = (message: string, status: number, extra?: Record<string, unknown>) =>
  NextResponse.json({ message, ...extra }, { status, headers: { "Cache-Control": "private, no-store" } });

export async function viewer() {
  try {
    return await getVerifiedUser(await getSessionToken());
  } catch {
    return null;
  }
}
// Balance in cents (profiles store 5-cent units).
export async function balanceCents(uid: string) {
  const { rows } = await pool.query("select credits from seven.profiles where id=$1", [uid]);
  return Math.floor(Number(rows[0]?.credits ?? 0) * 5 + 1e-6);
}
export async function loadProject(uid: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { rows } = await pool.query("select * from seven.projects where id=$1 and owner_id=$2", [id, uid]);
  if (!rows.length) return null;
  const { rows: sessions } = await pool.query(
    "select s.id,s.position,s.title,s.synopsis,s.prompt,s.duration,s.status,s.render_id,s.attempts,s.error,s.updated_at,r.cost,jsonb_array_length(r.payload->'lengths') as takes,jsonb_array_length(r.payload->'parts') as remaining from seven.project_sessions s left join seven.renders r on r.id=s.render_id where s.project_id=$1 order by s.position",
    [id],
  );
  const settings: ProjectSettings = cleanProjectSettings(rows[0].settings);
  const list = sessions.map((s) => {
    let price = 0;
    try {
      price = sessionPrice(settings, s.duration);
    } catch {}
    const takes = Number(s.takes) || 0,
      remaining = s.cost === null ? Number(s.remaining) || 0 : 0;
    return {
      id: s.id,
      position: s.position,
      title: s.title,
      synopsis: s.synopsis,
      prompt: s.prompt,
      duration: s.duration,
      status: s.status,
      error: s.error,
      attempts: s.attempts,
      price,
      charged: s.status === "done" ? Number(s.cost) || 0 : 0,
      video: s.status === "done" && s.render_id ? "/api/movie?id=" + s.render_id : null,
      progress: s.status === "rendering" && takes ? { done: takes - remaining, total: takes } : null,
    };
  });
  const { videoModel, ...shown } = settings;
  return { project: { ...rows[0], settings: { ...shown, speed: videoModel === "happywan-prime" ? "pro" : "standard" } }, settings, sessions: list };
}
export async function renumber(projectId: string) {
  await pool.query(
    "update seven.project_sessions s set position=o.n from (select id,row_number() over(order by position,created_at) as n from seven.project_sessions where project_id=$1) o where s.id=o.id",
    [projectId],
  );
  await pool.query("update seven.projects set updated_at=now() where id=$1", [projectId]);
}
