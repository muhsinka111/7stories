// Temporary: makes one short clip on each fal model to confirm every call works.
// Runs only while FAL_CHECK_TOKEN is set in Railway. Remove after the check.
import { timingSafeEqual } from "node:crypto";
import { videoModels } from "@/lib/rates";
import { falInput, falSubmit, falResult } from "@/lib/fal";

const jobs = new Map<
  string,
  { status: string; response: string; url?: string; failed?: boolean }
>();
export async function GET(req: Request) {
  const want = process.env.FAL_CHECK_TOKEN,
    got = new URL(req.url).searchParams.get("token") || "";
  if (
    !want ||
    want.length !== got.length ||
    !timingSafeEqual(Buffer.from(want), Buffer.from(got))
  )
    return new Response(null, { status: 404 });
  const models = Object.keys(videoModels).filter((k) => videoModels[k].fal);
  if (new URL(req.url).searchParams.has("start") && !jobs.size)
    for (const k of models)
      try {
        jobs.set(
          k,
          await falSubmit(
            k,
            falInput(k, {
              prompt:
                "2D cartoon animation. A small red fox waves hello in a sunny meadow.",
              duration: videoModels[k].min,
              resolution: "480p",
              aspect: "16:9",
              style: "2D cartoon animation",
            }),
          ),
        );
      } catch (e) {
        jobs.set(k, { status: "", response: "", failed: true });
        console.warn("fal check submit", k, (e as Error).message);
      }
  const report: Record<string, string> = {};
  for (const [k, j] of jobs) {
    if (!j.url && !j.failed && j.status)
      try {
        Object.assign(j, await falResult(j));
      } catch (e) {
        report[k] = "error " + (e as Error).message;
        continue;
      }
    report[k] = j.failed ? "failed" : j.url || "rendering";
  }
  return Response.json(report, { headers: { "Cache-Control": "no-store" } });
}
