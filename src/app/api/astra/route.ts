import { NextResponse } from "next/server";
import { allowRequest, getVerifiedUser } from "@/lib/supabase";
import { getSessionToken } from "@/lib/session";
import { astraPick, namedModel, videoModels, offerOnlyHappyWan } from "@/lib/rates";

// Models Astra may choose without being asked. HappyWan is the default; the
// rest are picked only for what they clearly do better.
const strengths: Record<string, string> = {
  happywan:
    "Default for everything: real people, families, weddings, pets, travel, ads, dialogue and narration, history, long films.",
  hailuo: "Family cartoons and Pixar or Disney style 3D animation.",
  pixverse: "Anime, manga, Ghibli-like, claymation or comic book looks.",
  kling:
    "Realistic 3D anatomy, medical, biology or science explainers, such as a journey inside the body.",
  seedance:
    "Big cinematic action with many fast cuts: battles, monsters, explosions, chases, or a music video.",
};

/**
 * POST /api/astra — Astra reads a brief and chooses the model that suits it.
 * Body: { brief, length, media }. Returns { model, reason }.
 */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const brief = String(body?.brief ?? "").slice(0, 3000).trim(),
    length = Math.max(2, Math.min(600, Math.round(Number(body?.length) || 5))),
    media = body?.media === true;
  // Without an account, a named model or with photos, the quick rules decide.
  const quick = astraPick(brief, length, media);
  // 7Stories offers HappyWan only, so there is nothing for Astra to choose.
  if (offerOnlyHappyWan) return NextResponse.json({ model: quick, reason: "" });
  const user = brief.length >= 12 ? await getVerifiedUser(await getSessionToken()) : null;
  const key = process.env.OPENAI_API_KEY;
  if (
    !user ||
    !key ||
    media ||
    namedModel(brief) ||
    !(await allowRequest("astra-pick:" + user.id, 120))
  )
    return NextResponse.json({ model: quick, reason: "" });
  const system = [
    "You are Astra, the director at 7stories, an AI movie maker. Choose the video model for the customer's movie brief.",
    "Pick happywan unless the brief clearly needs one of the other models' strengths. When unsure, pick happywan. Never pick for price.",
    ...Object.entries(strengths).map(([k, v]) => `- ${k}: ${v}`),
    'Return strict JSON: {"model": one of the keys above, "reason": one short sentence for the customer, under 15 words, naming what in the brief led to the choice}.',
  ].join("\n");
  try {
    const r = await fetch(
      (process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1").replace(/\/$/, "") +
        "/chat/completions",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: 0,
          max_completion_tokens: 80,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: system },
            { role: "user", content: brief },
          ],
        }),
        signal: AbortSignal.timeout(12000),
      },
    );
    const data = await r.json();
    const out = JSON.parse(data.choices?.[0]?.message?.content ?? "{}");
    const model = Object.hasOwn(strengths, out.model) ? out.model : quick;
    // A model that can't make this length leaves the movie on HappyWan.
    const fits = !videoModels[model].textOnly || length <= videoModels[model].max;
    return NextResponse.json({
      model: fits ? model : "happywan",
      reason: fits && model !== "happywan" ? String(out.reason ?? "").slice(0, 140) : "",
    });
  } catch {
    return NextResponse.json({ model: quick, reason: "" });
  }
}
