// Shared by the studio (client) and /api/link-to-prompt (server): find YouTube
// links in the idea box and pull out the 11-character video id.
const HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
  "youtu.be",
  "www.youtu.be",
]);
const ID = /^[A-Za-z0-9_-]{11}$/;

/** Matches YouTube links with or without "https://". */
export const YOUTUBE_LINK =
  /(?:https?:\/\/)?(?:www\.|m\.|music\.)?(?:youtube(?:-nocookie)?\.com\/(?:watch\?[^\s]*|shorts\/[\w-]{11}[^\s]*|embed\/[\w-]{11}[^\s]*|live\/[\w-]{11}[^\s]*|v\/[\w-]{11}[^\s]*)|youtu\.be\/[\w-]{11}[^\s]*)/gi;

/** Returns the video id when `raw` is a YouTube video URL, otherwise null. */
export function youtubeId(raw: string): string | null {
  let s = String(raw ?? "").trim();
  if (!s || s.length > 500) return null;
  if (!/^https?:\/\//i.test(s)) s = "https://" + s;
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  if (u.username || u.password || u.port) return null;
  const host = u.hostname.toLowerCase();
  if (!HOSTS.has(host)) return null;
  let id: string | null = null;
  if (host.endsWith("youtu.be")) id = u.pathname.split("/")[1] || null;
  else if (u.pathname === "/watch") id = u.searchParams.get("v");
  else {
    const m = u.pathname.match(/^\/(?:shorts|embed|live|v)\/([^/?#]+)/);
    id = m ? m[1] : null;
  }
  return id && ID.test(id) ? id : null;
}

export function findYoutubeLinks(text: string) {
  const out: { url: string; id: string }[] = [];
  for (const m of String(text ?? "").matchAll(YOUTUBE_LINK)) {
    const id = youtubeId(m[0].replace(/[).,;!?]+$/, ""));
    if (id && !out.some((x) => x.id === id)) out.push({ url: m[0], id });
  }
  return out;
}

/** The text with every YouTube link removed (what the user wrote besides the link). */
export const withoutYoutubeLinks = (text: string) =>
  String(text ?? "").replace(YOUTUBE_LINK, " ").replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();

/** True when the idea box holds little more than a YouTube link. */
export function mostlyYoutubeLink(text: string) {
  return findYoutubeLinks(text).length > 0 && withoutYoutubeLinks(text).length <= 40;
}

/** A direct image link (jpg, png, webp, gif) on its own in the idea box. */
export function imageLinkIn(text: string): string | null {
  const t = String(text ?? "").trim();
  if (!/^https?:\/\/\S+$/i.test(t)) return null;
  try {
    const u = new URL(t);
    return /\.(jpe?g|png|webp|gif)$/i.test(u.pathname) ? u.href : null;
  } catch {
    return null;
  }
}
