import { storyboard, type Shot, type Track } from "@/lib/astra";
import { cleanMovieTitle } from "@/lib/movieTitle";
import { wan, advance, wanReady, WAN_DOWN } from "@/lib/wan";
import { frame, pool } from "@/lib/movies";
import { splitTime, clips, offered } from "@/lib/rates";
import { NextResponse } from "next/server";
import { generateStory } from "@/lib/story";
import {
  allowRequest,
  getSupabaseAdmin,
  getVerifiedUser,
} from "@/lib/supabase";
import { getSessionToken } from "@/lib/session";
import { quote, cents, usd } from "@/lib/rates";
import { reserve, finish, firstMovieFor } from "@/lib/billing";
import { usesFal, falInput, falSubmit } from "@/lib/fal";
import { writeShots } from "@/lib/astraPrompt";

/**
 * POST /api/generate
 * The core feature: build a brand story from a plot arc + raw facts.
 */
export async function POST(request: Request) {
  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const {
    plotKey,
    facts,
    company,
    tone,
    audience,
    category,
    style,
    format,
    videoModel,
    imageModel,
    model,
    referenceImages,
    language,
    aspectRatio,
    resolution,
    seed,
    assetMode,
    docIds,
  } = body ?? {};

  if (typeof plotKey !== "string" || typeof facts !== "string") {
    return NextResponse.json(
      { error: "plotKey and facts are required" },
      { status: 400 },
    );
  }
  if (!facts.trim()) {
    return NextResponse.json({ error: "facts_required" }, { status: 400 });
  }

  if (Array.isArray(referenceImages) && referenceImages.length > 50)
    return NextResponse.json(
      { error: "too_many_photos", message: "Select up to 50 photos." },
      { status: 400 },
    );
  // Attach uploaded document text as story context when the user supplies docIds.
  let mergedFacts: string = facts;
  if (Array.isArray(docIds) && docIds.length) {
    const token = await getSessionToken();
    const user = await getVerifiedUser(token);
    if (user) {
      const supabase = getSupabaseAdmin();
      const { data } = await supabase
        .from("documents")
        .select("name,text_content")
        .in("id", docIds)
        .eq("user_id", user.id);
      const context = (data || [])
        .map((d) => `[${d.name}]\n${(d.text_content || "").slice(0, 8000)}`)
        .join("\n\n");
      if (context) mergedFacts = `CONTEXT DOCUMENTS:\n${context}\n\n${facts}`;
    }
  }

  // Server-side auth + credit enforcement (generation requires sign-in + balance).
  const token = await getSessionToken();
  const user = await getVerifiedUser(token);
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const s = {
    assetMode: assetMode ?? "text",
    duration: body.duration ?? 5,
    // Only HappyWan models are offered; anything else falls back to HappyWan.
    videoModel: videoModel && offered(videoModel) ? videoModel : "happywan",
    model: model ?? "gpt-4o-mini",
    resolution: resolution ?? "480p",
  };
  let previous = 0;
  let priorShots: Shot[] = [],
    priorLengths: number[] = [],
    continuity = "";
  if (body.extend) {
    const { rows } = await pool.query(
      "select payload from seven.renders join seven.movies using(id) where id=$1 and owner_id=$2 and cost>0",
      [body.extend, user.id],
    );
    if (!rows[0] || !["video", "both"].includes(s.assetMode))
      return fail("Choose your own completed movie.", 400);
    const source = rows[0].payload;
    previous = source.total;
    if (
      source.lengths?.length === source.story.sections.length &&
      source.lengths.reduce((total: number, n: number) => total + n, 0) ===
        previous
    ) {
      priorShots = source.story.sections;
      priorLengths = source.lengths;
    } else {
      priorShots = [
        {
          heading: "Original movie",
          body: source.story.hook || source.story.title,
        },
      ];
      priorLengths = [previous];
    }
    const sections: Shot[] = source.story.sections ?? [];
    const opening = sections.length > 1 ? sections[0].body.slice(0, 1000) : "";
    const ending = (sections.at(-1)?.body ?? source.story.hook ?? "").slice(0, 1400);
    mergedFacts =
      "Previous film: " +
      source.story.title +
      (opening ? "\nOpening scene (cast and look): " + opening : "") +
      "\nFinal scene: " +
      ending +
      "\nWrite the next part of the same film, starting right after the final scene. Keep the same characters with the same names, faces, clothes and personalities, the same setting and the same visual style. Add new main characters only if the brief asks for them." +
      "\nContinue with: " +
      mergedFacts;
    // Sent with every shot, so the video model keeps the same people and look.
    continuity = [
      "Continuity: same characters with the same faces, hair and clothes, same place, light and color grade. No new main characters unless the scene says so.",
      "Film so far: " + [opening, ending].filter(Boolean).join(" ").slice(0, 900),
    ].join("\n");
    if (
      previous + s.duration > 600 ||
      source.resolution !== s.resolution ||
      source.aspect !== aspectRatio
    )
      return fail(
        "Keep the original resolution and frame. Maximum total is ten minutes.",
        400,
      );
  }
  let price;
  try {
    price = quote(
      { ...s, extend: body.extend },
      { first: await firstMovieFor(user.id) },
    );
  } catch {
    return fail("Unsupported model or format.", 400);
  }
  const startFrame = body.startFrame;
  if (
    startFrame !== undefined &&
    (previous ||
      s.assetMode !== "video" ||
      typeof startFrame !== "string" ||
      startFrame.length > 1800000 ||
      !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(startFrame) ||
      referenceImages?.length ||
      body.tracks?.length)
  )
    return fail("Choose either a starting frame or cast references.", 400);
  const tracks: Track[] = body.tracks ?? [];
  if (
    !Array.isArray(tracks) ||
    tracks.length > 10 ||
    tracks.some(
      (t) =>
        !t ||
        typeof t.url !== "string" ||
        !/^data:audio\/(mp3|wav);base64,/.test(t.url) ||
        t.url.length > 20000030 ||
        !Number.isFinite(t.seconds) ||
        t.seconds < 2 ||
        t.seconds > 45,
    ) ||
    tracks.reduce((n, t) => n + t.seconds, 0) > 45 ||
    (previous && tracks.length)
  )
    return fail(
      "Use up to 10 MP3 or WAV clips, 2–45 seconds each and 45 seconds combined, on the opening scene.",
      400,
    );
  const fal = price.motion > 0 && usesFal(s.videoModel);
  if (
    fal &&
    (previous ||
      startFrame !== undefined ||
      tracks.length ||
      (Array.isArray(referenceImages) && referenceImages.length))
  )
    return fail(
      "This model makes new clips from your words. Choose Movie or Pro to use photos, audio, a starting frame or to continue a movie.",
      400,
    );
  if (fal && !process.env.FAL_KEY && !body.planOnly)
    return fail("This model isn't available yet. Choose Movie or Pro.", 503);
  if (body.planOnly) {
    if (!price.motion || !price.script) return fail("Choose a writer.", 400);
    price.max = Math.ceil(price.script * 800);
  }
  if (body.maxCents !== price.max)
    return fail("Price changed. Refresh the page to review it.", 409);
  if (price.motion > 0 && !fal && !body.planOnly && !(await wanReady()))
    return fail(WAN_DOWN, 503);
  if (!(await allowRequest("generate:" + user.id, 60)))
    return fail("Try again later.", 429);
  const uid = user.id,
    db = getSupabaseAdmin(),
    rid = await reserve(uid, price.max);
  if (!rid)
    return NextResponse.json(
      {
        error: "insufficient_credits",
        message:
          "This video costs " +
          usd(price.max) +
          ". Add funds to your balance to make it.",
      },
      { status: 402 },
    );
  let spent = 0;
  try {
    const direct: Shot[] =
      body.shots ?? (s.model === "direct" ? storyboard(facts, s.duration) : []);
    if (
      s.model === "direct" &&
      (!Array.isArray(direct) ||
        direct.length !== splitTime(s.duration).length ||
        direct.some(
          (x) =>
            !x ||
            typeof x.heading !== "string" ||
            typeof x.body !== "string" ||
            !x.body.trim() ||
            x.body.length > 16000,
        ))
    )
      throw Error("Invalid script");
    const story: import("@/lib/story").GeneratedStory =
      s.model === "direct"
        ? {
            title: cleanMovieTitle(company, facts).slice(0, 65),
            hook: facts.slice(0, 180),
            sections: direct,
            cta: "",
          }
        : await generateStory(
            {
              scenes: price.motion ? splitTime(s.duration) : undefined,
              videoModel: price.motion ? s.videoModel : undefined,
              shots: fal
                ? splitTime(s.duration).map((n) => clips(n, s.videoModel))
                : undefined,
              plotKey,
              facts: mergedFacts,
              company: company || "",
              tone,
              audience,
              category,
              style,
              format,
              model: s.model,
              language,
              seed,
              assetMode: "text",
            },
            (cost) => (spent += cost),
          );
    story.assets = [];
    // A writer sometimes returns more scenes than clips: fold the extras into the last clip.
    const clipCount = splitTime(s.duration).length;
    if (s.model !== "direct" && story.sections.length > clipCount) {
      const extra = story.sections.splice(clipCount - 1);
      story.sections.push({
        heading: extra[0].heading,
        body: extra.map((x) => x.body).join("\n"),
      });
    }
    if (body.planOnly) {
      if (
        story.sections.length !== splitTime(s.duration).length ||
        story.sections.some((s) => !s.body.trim())
      )
        throw Error("Scene count mismatch");
      const amount = await finish(uid, rid, Math.min(price.max, cents(spent)));
      return NextResponse.json({ story, price: usd(amount) });
    }
    if (price.cover) {
      const response = await fetch(
        "https://api.openai.com/v1/images/generations",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + process.env.OPENAI_API_KEY,
          },
          body: JSON.stringify({
            model: "gpt-image-1",
            quality: "medium",
            size:
              aspectRatio === "16:9"
                ? "1536x1024"
                : aspectRatio === "9:16"
                  ? "1024x1536"
                  : "1024x1024",
            prompt: (body.avatar === true && s.assetMode === "image"
              ? "Single original character portrait, centered, expressive face, neutral background, no text. " +
                String(style).slice(0, 60) +
                " " +
                facts
              : style + " cinematic poster without lettering. " + story.hook
            ).slice(0, 450),
            output_format: "jpeg",
          }),
        },
      );
      const result = await response.json();
      if (!response.ok || !result.data?.[0]?.b64_json || !result.usage)
        throw Error("Image failed");
      spent +=
        (result.usage.input_tokens * 5 + result.usage.output_tokens * 40) / 1e6;
      story.assets.push({
        kind: "image",
        url: "data:image/jpeg;base64," + result.data[0].b64_json,
        provider: "OpenAI",
      });
    }
    if (price.motion) {
      const refs = Array.isArray(referenceImages) ? referenceImages : [];
      if (
        refs.some(
          (x) =>
            typeof x !== "string" ||
            !/^data:image\/(jpeg|png|webp);base64,|^https:\/\//.test(x),
        )
      )
        throw Error("Invalid photo");
      const parts = splitTime(s.duration);
      const aspect = ["16:9", "9:16", "1:1", "4:3"].includes(aspectRatio)
        ? aspectRatio
        : "16:9";
      if (story.sections.length !== parts.length)
        throw Error("Scene count mismatch");
      const prompts = story.sections.map((section) =>
        [
          style,
          language,
          company && ["brand", "product"].includes(category)
            ? category + " name: " + String(company).slice(0, 100)
            : "",
          section.body,
          // Last, so HappyWan's 1,500-character limit trims the reference, never the scene.
          continuity,
        ]
          .filter(Boolean)
          .join("\n"),
      );
      const prompt = [
        previous || startFrame
          ? "Continue from this exact frame."
          : refs.length
            ? "Use Image 1 as the main character. Match the other reference images in order."
            : "",
        tracks.length
          ? "Use " +
            tracks.map((_, i) => "Audio " + (i + 1)).join(", ") +
            " as audio references."
          : "",
        prompts[0],
      ]
        .filter(Boolean)
        .join("\n")
        .slice(0, 20000);
      if (fal) {
        // Each scene becomes shots no longer than the model makes at once.
        // All shots render at the same time and are joined in order.
        const look = [
          style,
          language,
          company && ["brand", "product"].includes(category)
            ? category + " name: " + String(company).slice(0, 100)
            : "",
        ]
          .filter(Boolean)
          .join("\n");
        const shots = story.sections.flatMap((section, i) => {
          const lengths = clips(parts[i], s.videoModel);
          const rows = section.body
            .split(/\n+/)
            .map((l) => l.trim())
            .filter(Boolean);
          const lines =
            rows.length === lengths.length
              ? rows
              : section.body
                  .split(/\n+|(?<=[.!?])\s+/)
                  .map((l) => l.trim())
                  .filter(Boolean);
          return lengths.map((seconds, j) => {
            const n = lengths.length;
            const from = Math.floor((j * lines.length) / n),
              to = Math.floor(((j + 1) * lines.length) / n);
            const body =
              n === 1
                ? section.body
                : lines.length >= n
                  ? lines.slice(from, to).join(" ")
                  : "Shot " +
                    (j + 1) +
                    " of " +
                    n +
                    ", from a new camera angle. Show only this moment and move the action forward. Scene: " +
                    section.body;
            return {
              heading: n === 1 ? section.heading : section.heading + " · shot " + (j + 1),
              body,
              seconds,
            };
          });
        });
        const consistent =
          shots.length > 1
            ? "Keep the same subject, look, colors and lighting in every shot."
            : "";
        // Astra writes each shot the way this model follows best.
        const written = await writeShots(s.videoModel, shots, {
          look: look,
          aspect,
          language: typeof language === "string" ? language : undefined,
        });
        spent += written?.cost ?? 0;
        const jobs = await Promise.all(
          shots.map((shot, i) =>
            falSubmit(
              s.videoModel,
              falInput(s.videoModel, {
                prompt:
                  written?.prompts?.[i] ??
                  [look, consistent, shot.body, continuity].filter(Boolean).join("\n"),
                duration: shot.seconds,
                resolution: s.resolution,
                aspect,
                style: typeof style === "string" ? style : undefined,
              }),
            ),
          ),
        );
        const lengths = shots.map((shot) => shot.seconds);
        const { error } = await db
          .from("renders")
          .update({
            task: jobs[0].task,
            payload: {
              story: {
                ...story,
                sections: shots.map(({ heading, body }) => ({ heading, body })),
              },
              spent,
              motion: price.motion,
              model: s.videoModel,
              aspect,
              resolution: s.resolution,
              parts: lengths,
              lengths,
              previous: null,
              total: s.duration,
              prompts,
              provider: "fal",
              jobs,
            },
          })
          .eq("id", rid)
          .eq("owner_id", uid);
        if (error) throw Error("Storage failed");
        return NextResponse.json({ rid }, { status: 202 });
      }
      const job = await wan("services/aigc/video-generation/video-synthesis", {
        model: s.videoModel,
        input: {
          prompt,
          ...(previous || startFrame
            ? {
                media: [
                  {
                    url: startFrame ?? (await frame(body.extend)),
                    type: "first_frame",
                  },
                ],
              }
            : refs.length || tracks.length
              ? {
                  media: [
                    ...refs.map((url) => ({ url, type: "reference_image" })),
                    ...tracks.map(({ url }) => ({
                      url,
                      type: "reference_audio",
                    })),
                  ],
                }
              : {}),
        },
        parameters: {
          duration: parts[0],
          ratio: previous || startFrame ? "adaptive" : aspect,
          resolution: s.resolution.toUpperCase(),
          audio: true,
        },
      });
      if (!job.task_id) throw Error("Submission failed");
      const { error } = await db
        .from("renders")
        .update({
          task: job.task_id,
          payload: {
            story: { ...story, sections: [...priorShots, ...story.sections] },
            spent,
            motion: price.motion,
            model: s.videoModel,
            aspect,
            resolution: s.resolution,
            parts,
            lengths: [...priorLengths, ...parts],
            previous: body.extend || null,
            total: previous + s.duration,
            prompts,
          },
        })
        .eq("id", rid)
        .eq("owner_id", uid);
      if (error) throw Error("Storage failed");
      return NextResponse.json({ rid }, { status: 202 });
    }
    const amount = await finish(uid, rid, Math.min(price.max, cents(spent)));
    return NextResponse.json({ story, cost: amount / 5, price: usd(amount) });
  } catch (e) {
    console.warn(
      "Generation failed:",
      String(e instanceof Error ? e.message : e).slice(0, 200),
    );
    await finish(uid, rid, 0);
    return fail(
      e instanceof Error && e.message === "wan_account"
        ? WAN_DOWN
        : e instanceof Error && e.message.includes("(429)")
        ? "OpenAI is currently rate or quota limited. For video, choose Astra · Direct. Your reservation was released."
        : e instanceof Error && e.message === "prompt_limit"
          ? "Shorten your brief or remove a document."
          : "Generation failed. Your reservation was released.",
      502,
    );
  }
}
function fail(message: string, status: number) {
  return NextResponse.json({ message }, { status });
}
export async function GET(req: Request) {
  const user = await getVerifiedUser(await getSessionToken());
  if (!user) return fail("Sign in to view renders.", 401);
  const uid = user.id,
    rid = new URL(req.url).searchParams.get("id");
  if (!rid) {
    const { rows } = await pool.query(
      "select id,created_at,cost,(payload->>'total')::int as duration,payload->>'resolution' as resolution,payload->>'aspect' as aspect,payload->>'model' as model,jsonb_array_length(payload->'parts') as remaining,payload->'lengths' as lengths,payload->>'previous' as previous,held,payload->'story'->'sections' as scenes,payload->'story'->>'title' as title, payload->'story'->>'hook' as hook from seven.renders where owner_id=$1 and task is not null and (cost is null or cost>0) order by created_at desc limit 30",
      [uid],
    );
    return NextResponse.json({
      pending: rows.map(({ hook, ...row }) => ({
        ...row,
        title: cleanMovieTitle(row.title, hook),
      })),
    });
  }
  if (!/^[a-f0-9-]{36}$/i.test(rid)) return fail("Invalid movie.", 400);
  const { rows } = await pool.query(
    "select cost,held,payload from seven.renders where id=$1 and owner_id=$2 and task is not null",
    [rid, uid],
  );
  if (!rows.length) return fail("No such movie.", 404);
  const { cost, payload } = rows[0];
  const movie = {
    id: rid,
    title: cleanMovieTitle(payload.story?.title, payload.story?.hook),
    scenes: payload.story.sections,
    remaining: cost === null ? payload.parts.length : 0,
    duration: payload.total,
    lengths: payload.lengths,
    previous: payload.previous,
    held: rows[0].held,
    resolution: payload.resolution,
    model: payload.model,
    aspect: payload.aspect,
    cost,
  };
  if (cost === null) {
    void advance(rid).catch(() => {});
    return NextResponse.json(
      { rid, movie },
      { status: 202, headers: { "Cache-Control": "private, no-store" } },
    );
  }
  if (!cost) return fail("Render failed. Nothing was charged.", 410);
  const story = payload.story;
  story.assets.push({
    kind: "video",
    url: "/api/movie?id=" + rid,
    provider: payload.model,
  });
  return NextResponse.json(
    { movie, story, cost: cost / 5, price: usd(cost) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
