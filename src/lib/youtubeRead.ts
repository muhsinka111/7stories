// Server-only: read a public YouTube video's title, channel, description and
// captions. Only ever talks to youtube.com, and only with a validated video id.

export type YoutubeInfo = {
  id: string;
  title: string;
  channel: string;
  description: string;
  thumbnail: string;
  seconds: number;
  transcript: string;
  transcriptLanguage: string;
  blocked: boolean;
};

const IOS_UA = "com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X;)";
const BROWSER_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const TRANSCRIPT_MAX = 14000;

type Track = { baseUrl: string; languageCode: string; kind?: string };

async function get(url: string, init: RequestInit = {}, ms = 12000) {
  return fetch(url, { ...init, signal: AbortSignal.timeout(ms), redirect: "follow", cache: "no-store" });
}

type YtPlayer = {
  videoDetails?: { title?: string; author?: string; lengthSeconds?: string; shortDescription?: string };
  captions?: { playerCaptionsTracklistRenderer?: { captionTracks?: Track[] } };
  playabilityStatus?: { status?: string };
};

const decode = (s: string) =>
  s
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/\s+/g, " ")
    .trim();

function pickTrack(tracks: Track[]) {
  const en = (t: Track) => t.languageCode === "en" || t.languageCode.startsWith("en-");
  return (
    tracks.find((t) => en(t) && t.kind !== "asr") ||
    tracks.find(en) ||
    tracks.find((t) => t.kind !== "asr") ||
    tracks[0]
  );
}

function transcriptText(body: string) {
  let parts: string[] = [];
  const t = body.trim();
  if (t.startsWith("{")) {
    try {
      const j = JSON.parse(t);
      parts = (j.events ?? []).map((e: { segs?: { utf8?: string }[] }) => (e.segs ?? []).map((s) => s.utf8 ?? "").join(""));
    } catch {}
  } else if (t.startsWith("<")) {
    for (const m of t.matchAll(/<(?:text|p)\b[^>]*>([\s\S]*?)<\/(?:text|p)>/g)) parts.push(m[1]);
  }
  const text = decode(parts.join(" ").replace(/\[[^\]]{1,30}\]/g, " "));
  return text.length > TRANSCRIPT_MAX ? text.slice(0, TRANSCRIPT_MAX) : text;
}

async function fetchTranscript(tracks: Track[]) {
  const order = [pickTrack(tracks), ...tracks].filter(Boolean) as Track[];
  const tried = new Set<string>();
  for (const tr of order.slice(0, 3)) {
    if (tried.has(tr.baseUrl)) continue;
    tried.add(tr.baseUrl);
    try {
      const u = new URL(tr.baseUrl);
      if (u.hostname !== "www.youtube.com" && u.hostname !== "youtube.com") continue;
      u.searchParams.set("fmt", "json3");
      const r = await get(u.href, { headers: { "User-Agent": IOS_UA } }, 10000);
      if (!r.ok) continue;
      const text = transcriptText(await r.text());
      if (text.length > 20) return { text, language: tr.languageCode + (tr.kind === "asr" ? " (auto)" : "") };
    } catch {}
  }
  return { text: "", language: "" };
}

async function player(id: string) {
  const r = await get("https://www.youtube.com/youtubei/v1/player?prettyPrint=false", {
    method: "POST",
    headers: { "Content-Type": "application/json", "User-Agent": IOS_UA },
    body: JSON.stringify({ context: { client: { clientName: "IOS", clientVersion: "20.10.4", hl: "en" } }, videoId: id }),
  });
  if (!r.ok) return null;
  return r.json();
}

async function watchPage(id: string) {
  const r = await get("https://www.youtube.com/watch?v=" + id + "&hl=en", {
    headers: { "User-Agent": BROWSER_UA, "Accept-Language": "en" },
  });
  if (!r.ok) return null;
  const html = await r.text();
  const m = html.match(/ytInitialPlayerResponse\s*=\s*(\{[\s\S]+?\});\s*(?:var|const|let)\s/);
  if (!m) return null;
  try {
    return JSON.parse(m[1]);
  } catch {
    return null;
  }
}

async function oembed(id: string) {
  try {
    const r = await get("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + id), {}, 8000);
    if (!r.ok) return null;
    return (await r.json()) as { title?: string; author_name?: string; thumbnail_url?: string };
  } catch {
    return null;
  }
}

const tracksOf = (p: YtPlayer | null | undefined): Track[] =>
  (p?.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? []).filter((t) => typeof t?.baseUrl === "string");

export async function readYoutube(id: string): Promise<YoutubeInfo | { error: "not_found" | "unavailable" }> {
  if (!/^[A-Za-z0-9_-]{11}$/.test(id)) return { error: "not_found" };
  const [oe, pl] = await Promise.all([oembed(id), player(id).catch(() => null)]);
  let p: YtPlayer | null = pl;
  let tracks = tracksOf(p);
  if (!p?.videoDetails || !tracks.length) {
    const w = await watchPage(id).catch(() => null);
    if (w?.videoDetails && (!p?.videoDetails || tracksOf(w).length)) p = { ...p, ...w, videoDetails: p?.videoDetails ?? w.videoDetails };
    if (!tracks.length) tracks = tracksOf(w);
  }
  const v = p?.videoDetails;
  const title = String(v?.title || oe?.title || "").trim();
  if (!title) return { error: oe === null && !p ? "unavailable" : "not_found" };
  let transcript = { text: "", language: "" };
  if (tracks.length) transcript = await fetchTranscript(tracks);
  return {
    id,
    title: title.slice(0, 300),
    channel: String(v?.author || oe?.author_name || "").slice(0, 200),
    description: String(v?.shortDescription || "").slice(0, 4000),
    thumbnail: String(oe?.thumbnail_url || "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg"),
    seconds: Number(v?.lengthSeconds) || 0,
    transcript: transcript.text,
    transcriptLanguage: transcript.language,
    blocked: tracks.length > 0 && !transcript.text,
  };
}

