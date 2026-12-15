// Temporary: runs once at startup while FAL_CHECK_RUN is set in Railway.
// Makes one short clip on each fal model and logs the result, and logs the
// owner's last two finished movies so they can be remade. Remove after the check.
import { videoModels } from "./rates";
import { falInput, falSubmit, falResult } from "./fal";
import { pool } from "./movies";

export async function falCheck() {
  try {
    const { rows } = await pool.query(
      "select r.created_at,r.payload->'story'->>'title' as title,r.payload->>'style' as style,r.payload->>'model' as model,(r.payload->>'total')::int as total,r.payload->>'aspect' as aspect,r.payload->'story'->'sections' as sections from seven.renders r join seven.profiles p on p.id=r.owner_id where lower(p.email)=lower($1) and r.cost>0 order by r.created_at desc limit 2",
      [process.env.ADMIN_EMAIL?.trim() || ""],
    );
    for (const [i, r] of rows.entries())
      console.log("fal check owner movie", i + 1, JSON.stringify(r).slice(0, 3000));
  } catch (e) {
    console.warn("fal check owner movies", (e as Error).message);
  }
  const models = Object.keys(videoModels).filter((k) => videoModels[k].fal);
  const jobs = await Promise.all(
    models.map(async (k) => {
      try {
        return await falSubmit(
          k,
          falInput(k, {
            prompt:
              "2D cartoon animation. A small red fox waves hello in a sunny meadow.",
            duration: videoModels[k].min,
            resolution: "480p",
            aspect: "16:9",
            style: "2D cartoon animation",
          }),
        );
      } catch (e) {
        console.warn("fal check", k, "submit failed", (e as Error).message);
        return null;
      }
    }),
  );
  const left = new Set(models.filter((_, i) => jobs[i]));
  const end = Date.now() + 20 * 60000;
  while (left.size && Date.now() < end) {
    await new Promise((r) => setTimeout(r, 15000));
    for (const k of [...left]) {
      const job = jobs[models.indexOf(k)]!;
      try {
        const res = await falResult(job);
        if ("url" in res) console.log("fal check", k, "ok", res.url);
        else if ("failed" in res) console.warn("fal check", k, "failed");
        else continue;
        left.delete(k);
      } catch (e) {
        console.warn("fal check", k, "status", (e as Error).message);
      }
    }
  }
  for (const k of left) console.warn("fal check", k, "still rendering after 20 minutes");
  console.log("fal check done");
}
