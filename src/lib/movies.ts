import { Pool } from "pg";
import { promisify } from "node:util";
import { execFile } from "node:child_process";
import { mkdtemp, rm, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
const run = promisify(execFile);
export const pool = new Pool({
  connectionString: process.env.DATABASE_PRIVATE_URL,
  max: 20,
});
export async function studio<T>(fn: (dir: string) => Promise<T>) {
  const dir = await mkdtemp(join(tmpdir(), "seven-"));
  try {
    return await fn(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
// Turns a customer's sound file into WAV. Only sound formats are opened, so a file
// posing as sound can't make ffmpeg read anything else.
export const toWav = (sound: Buffer) =>
  studio(async (dir) => {
    await writeFile(dir + "/sound", sound);
    await run("ffmpeg", [
      "-loglevel",
      "error",
      "-format_whitelist",
      "mp3,aac,mov,ogg,flac,wav,matroska",
      "-i",
      dir + "/sound",
      "-vn",
      "-ar",
      "48000",
      "-ac",
      "2",
      dir + "/sound.wav",
    ]);
    return readFile(dir + "/sound.wav");
  });
export async function frame(id: string) {
  const { rows } = await pool.query(
    "select media from seven.movies where id=$1",
    [id],
  );
  if (!rows.length) throw Error("Missing clip");
  return studio(async (dir) => {
    await writeFile(dir + "/old.mp4", rows[0].media);
    await run("ffmpeg", [
      "-loglevel",
      "error",
      "-sseof",
      "-1",
      "-i",
      dir + "/old.mp4",
      "-vf",
      "reverse,format=yuvj420p",
      "-frames:v",
      "1",
      "-q:v",
      "2",
      dir + "/end.jpg",
    ]);
    return (
      "data:image/jpeg;base64," +
      (await readFile(dir + "/end.jpg")).toString("base64")
    );
  });
}
export async function append(
  id: string,
  previous: string | undefined,
  url: string,
  seconds: number,
  task?: string,
) {
  if (new URL(url).protocol !== "https:") throw Error("Invalid result URL");
  const response = await fetch(url, { signal: AbortSignal.timeout(90000) });
  if (!response.ok) throw Error("Video download failed");
  const bytes = Buffer.from(await response.arrayBuffer());
  await studio(async (dir) => {
    await writeFile(dir + "/clip.mp4", bytes);
    await run(
      "ffmpeg",
      [
        "-loglevel",
        "error",
        "-i",
        "clip.mp4",
        "-t",
        String(seconds),
        "-vf",
        "fps=24,setsar=1",
        "-c:v",
        "libx264",
        "-threads",
        "3",
        "-crf",
        "18",
        "-preset",
        "veryfast",
        "-pix_fmt",
        "yuv420p",
        "-af",
        "apad",
        "-shortest",
        "-ar",
        "48000",
        "-ac",
        "2",
        "-c:a",
        "aac",
        "-movflags",
        "+faststart",
        "part.mp4",
      ],
      { cwd: dir },
    );
    if (previous) {
      const { rows } = await pool.query(
        "select media from seven.movies where id=$1",
        [previous],
      );
      await writeFile(dir + "/old.mp4", rows[0].media);
      await writeFile(dir + "/parts.txt", "file old.mp4\nfile part.mp4\n");
      await run(
        "ffmpeg",
        [
          "-loglevel",
          "error",
          "-f",
          "concat",
          "-safe",
          "1",
          "-i",
          "parts.txt",
          "-c",
          "copy",
          "-movflags",
          "+faststart",
          "movie.mp4",
        ],
        { cwd: dir },
      );
    }
    const file = await readFile(dir + (previous ? "/movie.mp4" : "/part.mp4"));
    // Capture a real frame, even when this clip extends an older movie.
    // A missing thumbnail must never cause an otherwise successful render to fail.
    let preview: string | null = null;
    try {
      await run(
        "ffmpeg",
        [
          "-loglevel",
          "error",
          "-ss",
          String(Math.min(seconds / 2, 1)),
          "-i",
          "part.mp4",
          "-frames:v",
          "1",
          "-vf",
          "scale=320:240:force_original_aspect_ratio=decrease",
          "-q:v",
          "5",
          "still.jpg",
        ],
        { cwd: dir },
      );
      preview = (await readFile(dir + "/still.jpg")).toString("base64");
    } catch {
      console.warn("Scene thumbnail unavailable");
    }
    return pool.query(
      `insert into seven.movies as m(id,media,last_task,previews) values($1,$2,$3,
       coalesce((select case when previews='[]'::jsonb then '[null]'::jsonb else previews end from seven.movies where id=$5::uuid),'[]'::jsonb)||jsonb_build_array($4::text))
       on conflict(id) do update set media=excluded.media,last_task=excluded.last_task,previews=m.previews||excluded.previews
       where m.last_task is distinct from excluded.last_task`,
      [id, file, task, preview, previous === id ? null : previous || null],
    );
  });
}
