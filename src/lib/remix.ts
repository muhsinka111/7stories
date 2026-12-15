import { splitTime, writing } from "./rates";
export const modes = {
  Remake: "Keep the sequence. Replace the cast and setting with your own.",
  Restyle: "Retell the action in a different visual style.",
  Reimagine: "Use the rhythm to tell a new story with a different ending.",
  Continue: "Start at the last frame and direct what happens next.",
};
export type Mode = keyof typeof modes;
export type Beat = {
  image: string;
  at: number;
  look: string;
  direction: string;
};
export type Source = {
  beats: Beat[];
  ending: string;
  last: string;
  duration: number;
  ratio: string;
};
export const remixMax = (frames: number) =>
  Math.ceil(800 * writing("gpt-4o-mini", frames * 2833 + 2200, 0, 1500));
export function socialPreview(link: string) {
  try {
    const u = new URL(link),
      host = u.hostname.replace(/^(www\.|m\.)/, ""),
      parts = u.pathname.split("/").filter(Boolean);
    if (u.protocol !== "https:" || u.username || u.password || u.port) return;
    const id =
      host === "youtu.be"
        ? parts[0]
        : ["youtube.com", "youtube-nocookie.com"].includes(host)
          ? parts[0] === "watch"
            ? u.searchParams.get("v")
            : ["shorts", "embed", "live"].includes(parts[0])
              ? parts[1]
              : null
          : null;
    if (id && /^[\w-]{11}$/.test(id))
      return {
        original: link,
        name: "YouTube",
        url: "https://www.youtube-nocookie.com/embed/" + id,
      };
    if (
      host === "instagram.com" &&
      ["reel", "reels", "p", "tv"].includes(parts[0]) &&
      /^[\w-]{5,40}$/.test(parts[1] || "")
    )
      return {
        original: link,
        name: "Instagram",
        url:
          "https://www.instagram.com/" +
          (parts[0] === "reels" ? "reel" : parts[0]) +
          "/" +
          parts[1] +
          "/embed/",
      };
    if (
      host === "tiktok.com" &&
      parts[1] === "video" &&
      /^\d{8,25}$/.test(parts[2] || "")
    )
      return {
        original: link,
        name: "TikTok",
        url: "https://www.tiktok.com/player/v1/" + parts[2],
      };
  } catch {}
}
export function makeShots(
  beats: Beat[],
  duration: number,
  sourceDuration: number,
  context: string,
) {
  const parts = splitTime(duration);
  let offset = 0;
  return parts.map((length, index) => {
    const start = offset;
    offset += length;
    const cues = beats.flatMap((b, i) => {
      const a = Math.max(start, (b.at / sourceDuration) * duration);
      const z = Math.min(
        offset,
        ((beats[i + 1]?.at ?? sourceDuration) / sourceDuration) * duration,
      );
      return z > a
        ? [
            "From " +
              (a - start).toFixed(2) +
              "s to " +
              (z - start).toFixed(2) +
              "s: " +
              b.direction.trim(),
          ]
        : [];
    });
    return {
      heading: "Scene " + (index + 1) + " · " + length + "s",
      body: context + "\n" + cues.join("\n"),
    };
  });
}
