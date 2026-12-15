import {reserve,finish} from "@/lib/billing";import {writing,cents} from "@/lib/rates";
import { allowRequest, getVerifiedUser } from "@/lib/supabase";
import { getSessionToken } from "@/lib/session";
import { NextResponse } from "next/server";

/**
 * POST /api/enhance — expand a short user idea into a rich, detailed
 * generation prompt that the story engine can work from.
 * Body: { idea, category?, style?, format?, model? }
 */
export async function POST(request: Request) {
  const userAccount = await getVerifiedUser(await getSessionToken());
  if (!userAccount)
    return NextResponse.json(
      { error: "Sign in to enhance prompts." },
      { status: 401 },
    );
  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const idea = String(body?.idea ?? "").trim();
  if (!idea) {
    return NextResponse.json({ error: "idea_required" }, { status: 400 });
  }

  if (JSON.stringify(body).length > 16000)
    return NextResponse.json({ error: "Prompt too long" }, { status: 413 });
  if (!(await allowRequest("enhance:" + userAccount.id, 30)))
    return NextResponse.json(
      { error: "Prompt limit reached. Try again later." },
      { status: 429 },
    );
  const apiKey = process.env.OPENAI_API_KEY;
  const baseURL = process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1";
  const model = "gpt-4o-mini"; // enhance always uses OpenAI (lightweight helper)
  if (!apiKey) {
    return NextResponse.json({ error: "config_missing" }, { status: 500 });
  }

  const system = [
    "You are a prompt engineer for 7stories, an AI cinematic storytelling studio.",
    "Your job: take a user's short, rough idea and turn it into a rich, detailed 'raw material' prompt.",
    "Expand it into vivid specifics the story engine can use: subject, who's involved, the emotional arc, key moments, sensory details, and what feeling the final story/image/video should carry.",
    "Do NOT write the story itself. Write the raw material and creative direction only.",
    "Keep it under ~220 words. Use concrete, sensory language. No filler, no cliches.",
  ].join("\n");

  const user = [
    `CATEGORY: ${body?.category ?? "general"}`,
    `STYLE: ${body?.style ?? "cinematic"}`,
    `FORMAT: ${body?.format ?? "story"}`,
    "",
    `THE USER'S IDEA:`,
    idea,
    "",
    "Now expand this into a rich raw-material prompt for the story engine.",
  ].join("\n");

  if(Buffer.byteLength(system+user)>11800)return NextResponse.json({error:"Please shorten your prompt."},{status:400})
  const rid=await reserve(userAccount.id,3)
  if(!rid)return NextResponse.json({error:"Your balance is too low."},{status:402})
  try {
    const res = await fetch(`${baseURL.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        max_completion_tokens:800,temperature: 0.7,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
    });
    if (!res.ok) {await finish(userAccount.id,rid,0);
      return NextResponse.json(
        { error: `Enhance failed (${res.status})` },
        { status: 502 },
      );
    }
    const data = await res.json();
    const usage=data.usage;const amount=await finish(userAccount.id,rid,Math.min(3,cents(writing(model,usage.prompt_tokens,usage.prompt_tokens_details?.cached_tokens||0,usage.completion_tokens))))
    const prompt = data?.choices?.[0]?.message?.content?.trim();
    if (!prompt) return NextResponse.json({ error: "empty" }, { status: 502 });
    return NextResponse.json({ ok: true, amount,prompt });
  } catch (e: any) {await finish(userAccount.id,rid,0);
    return NextResponse.json(
      { error: e?.message ?? "enhance_error" },
      { status: 500 },
    );
  }
}
