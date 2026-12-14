import { pool } from "@/lib/movies";
import { NextResponse } from "next/server";
import { getSupabaseAdmin, getUserFromToken } from "@/lib/supabase";
import { getSessionToken } from "@/lib/session";

export async function GET() {
  const token = await getSessionToken();
  const user = await getUserFromToken(token);
  if (!user)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("stories")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });
  if (error)
    return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ stories: data });
}

export async function POST(request: Request) {
  const token = await getSessionToken();
  const user = await getUserFromToken(token);
  if (!user)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const { audience, plotKey, title, facts, tone, assetMode, status, story } =
    body ?? {};
  if (!plotKey || !title || !story) {
    return NextResponse.json(
      { error: "plotKey, title, story required" },
      { status: 400 },
    );
  }

  const id =
    typeof body.id === "string" &&
    /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(body.id)
      ? body.id
      : crypto.randomUUID();
  const { rows } = await pool.query(
    `insert into seven.stories as project(id,user_id,category,audience,plot_key,title,facts,tone,asset_mode,status,story)
  values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
  on conflict(id) do update set category=excluded.category,audience=excluded.audience,plot_key=excluded.plot_key,title=excluded.title,facts=excluded.facts,tone=excluded.tone,asset_mode=excluded.asset_mode,story=excluded.story
  where project.user_id=excluded.user_id returning *`,
    [
      id,
      user.id,
      body.category ?? null,
      audience ?? "brand",
      plotKey,
      title,
      facts ?? "",
      tone ?? null,
      assetMode ?? "text",
      status ?? "draft",
      story,
    ],
  );
  if (!rows.length)
    return NextResponse.json({ error: "unable_to_save" }, { status: 409 });
  return NextResponse.json({ ok: true, story: rows[0] });
}
