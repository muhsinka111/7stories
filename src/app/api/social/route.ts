import { networks, uploadLimit, type Account } from "@/lib/networks";
import { getSessionToken } from "@/lib/session";
import { getVerifiedUser, allowRequest } from "@/lib/supabase";
import { pool } from "@/lib/movies";
const fail = (error: string, status = 400) =>
  Response.json({ error }, { status });
class ApiError extends Error {
  status: number;
  code?: string;
  constructor(status: number, code?: string) {
    super("Zernio " + status);
    this.status = status;
    this.code = code;
  }
}
async function api(
  path: string,
  body?: object,
  method = body ? "POST" : "GET",
) {
  const r = await fetch("https://zernio.com/api/v1" + path, {
    method,
    headers: {
      Authorization: "Bearer " + process.env.ZERNIO_API_KEY,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(45000),
  });
  if (!r.ok) {
    const d = await r.json().catch(() => ({}));
    console.error("social api", path.split("?")[0], r.status, d?.code || "");
    throw new ApiError(r.status, d?.code);
  }
  return r.status === 204 ? {} : r.json();
}
// One posting profile per 7Stories customer, stored in seven.publishers.
// The profile carries the 7Stories user id as externalId, which is unique on
// our posting account, so retries and races reuse the same profile.
async function profile(uid: string, create: boolean) {
  const read = async () =>
    (
      await pool.query(
        "select profile from seven.publishers where user_id=$1",
        [uid],
      )
    ).rows[0]?.profile as string | undefined;
  const id = await read();
  if (id || !create) return id;
  const externalId = "7stories_" + uid;
  let pid: string | undefined;
  try {
    const d = await api("/profiles", {
      name: "7Stories customer " + uid,
      externalId,
      color: "#e6c27a",
    });
    pid = d.profile?._id;
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 409) throw e;
  }
  if (!pid) {
    const d = await api("/profiles?externalId=" + encodeURIComponent(externalId));
    pid = (d.profiles || []).find(
      (p: { externalId?: string }) => p.externalId === externalId,
    )?._id;
  }
  if (!pid) throw Error();
  await pool.query(
    "insert into seven.publishers(user_id,profile) values($1,$2) on conflict(user_id) do nothing",
    [uid, pid],
  );
  return read();
}
async function accounts(id: string | undefined): Promise<Account[]> {
  if (!id) return [];
  const d = await api("/accounts?profileId=" + encodeURIComponent(id));
  return d.accounts
    .filter(
      (a: any) =>
        a.isActive !== false &&
        Object.hasOwn(networks, a.platform) &&
        (a.profileId?._id || a.profileId) === id,
    )
    .map((a: any) => ({
      id: a._id,
      username: a.username || a.displayName,
      platform: a.platform,
    }));
}
export async function GET() {
  const u = await getVerifiedUser(await getSessionToken());
  if (!u) return fail("Sign in and verify your email.", 401);
  if (!process.env.ZERNIO_API_KEY)
    return Response.json({ configured: false, accounts: [] });
  try {
    return Response.json({
      configured: true,
      accounts: await accounts(await profile(u.id, false)),
    });
  } catch {
    return fail("Cannot load connected accounts.", 502);
  }
}
export async function POST(req: Request) {
  const u = await getVerifiedUser(await getSessionToken());
  if (!u) return fail("Sign in and verify your email.", 401);
  if (!process.env.ZERNIO_API_KEY)
    return fail("Direct publishing is unavailable.", 503);
  const origin =
    process.env.SITE_URL || "https://www.7stories.com";
  if (req.headers.get("origin") !== new URL(origin).origin)
    return fail("Invalid origin.", 403);
  if (!(await allowRequest("social:" + u.id, 30)))
    return fail("Try again in an hour.", 429);
  const length = Number(req.headers.get("content-length"));
  if (!length || length > uploadLimit + 32768)
    return fail("Upload an MP4 up to 75 MB.", 413);
  const form = await req.formData().catch(() => null);
  if (!form) return fail("Invalid request.");
  const value = (k: string) => String(form.get(k) || "").trim();
  const action = value("action"),
    platform = value("platform");
  try {
    if (action === "connect" && Object.hasOwn(networks, platform)) {
      const id = await profile(u.id, true);
      if (!id) throw Error();
      const movie = value("movie");
      const back = new URL("/dashboard", origin);
      back.searchParams.set("tab", "publish");
      if (/^[a-f0-9-]{36}$/i.test(movie)) back.searchParams.set("movie", movie);
      const q = new URLSearchParams({
        profileId: id,
        redirect_url: back.href,
      });
      const { authUrl } = await api("/connect/" + platform + "?" + q);
      if (new URL(authUrl).protocol !== "https:") throw Error();
      return Response.json({ authUrl });
    }
    const list = await accounts(await profile(u.id, false));
    const ids = form.getAll("account");
    const chosen = list.filter((a) => ids.includes(a.id));
    if (!chosen.length || chosen.length !== ids.length)
      return fail("Choose your connected account.", 403);
    if (action === "disconnect" && chosen.length === 1) {
      await api(
        "/accounts/" + encodeURIComponent(chosen[0].id),
        undefined,
        "DELETE",
      );
      return Response.json({ removed: true });
    }
    const title = value("title"),
      content = value("caption"),
      visibility = value("visibility"),
      kids = value("kids");
    if (
      action !== "publish" ||
      !title ||
      title.length > 100 ||
      !content ||
      content.length >
        (chosen.some((a) => a.platform === "twitter") ? 280 : 2200)
    )
      return fail("Review title and caption length.");
    if (
      chosen.some((a) => a.platform === "youtube") &&
      (!["public", "unlisted", "private"].includes(visibility) ||
        !["yes", "no"].includes(kids))
    )
      return fail("Choose a YouTube audience and visibility.");
    const file = form.get("file");
    let media: Uint8Array;
    if (
      file instanceof File &&
      file.size &&
      file.size <= uploadLimit &&
      file.type === "video/mp4"
    )
      media = new Uint8Array(await file.arrayBuffer());
    else {
      const movie = value("movie");
      if (!/^[a-f0-9-]{36}$/i.test(movie)) return fail("Choose an MP4.");
      const r = await pool.query(
        "select media from seven.movies join seven.renders using(id) where id=$1 and owner_id=$2 and cost>0 and octet_length(media)<=$3",
        [movie, u.id, uploadLimit],
      );
      if (!r.rows.length)
        return fail("Choose a completed movie up to 75 MB.", 404);
      media = r.rows[0].media;
    }
    if (Buffer.from(media.subarray(4, 8)).toString() !== "ftyp")
      return fail("Invalid MP4.");
    const { uploadUrl, publicUrl } = await api("/media/presign", {
      filename: "movie.mp4",
      contentType: "video/mp4",
      size: media.length,
    });
    if (
      !publicUrl?.startsWith("https://") ||
      new URL(uploadUrl).protocol !== "https:"
    )
      throw Error();
    const sent = await fetch(uploadUrl, {
      method: "PUT",
      body: Buffer.from(media),
      headers: { "Content-Type": "video/mp4" },
      signal: AbortSignal.timeout(90000),
      redirect: "error",
    });
    if (!sent.ok) throw Error();
    const tiktokPrivacy = value("tiktokPrivacy");
    const tiktok = chosen.some((a) => a.platform === "tiktok");
    if (
      tiktok &&
      (![
        "PUBLIC_TO_EVERYONE",
        "MUTUAL_FOLLOW_FRIENDS",
        "FOLLOWER_OF_CREATOR",
        "SELF_ONLY",
      ].includes(tiktokPrivacy) ||
        value("tiktokConsent") !== "yes")
    )
      return fail("Choose who can see the TikTok post and confirm posting it.");
    const platforms = chosen.map((a) => ({
      platform: a.platform,
      accountId: a.id,
      ...(a.platform === "youtube"
        ? {
            platformSpecificData: {
              title,
              visibility,
              madeForKids: kids === "yes",
            },
          }
        : {}),
    }));
    const result = await api("/posts", {
      content,
      mediaItems: [{ type: "video", url: publicUrl }],
      platforms,
      publishNow: true,
      ...(tiktok
        ? {
            tiktokSettings: {
              privacy_level: tiktokPrivacy,
              allow_comment: true,
              allow_duet: true,
              allow_stitch: true,
              content_preview_confirmed: true,
              express_consent_given: true,
              video_made_with_ai: true,
            },
          }
        : {}),
    });
    return Response.json({
      results: chosen.map((a) => {
        const p = result.post?.platforms?.find(
          (p: any) => (p.accountId?._id || p.accountId) === a.id,
        );
        return (
          networks[a.platform] +
          " · " +
          a.username +
          " — " +
          (p?.status || "submitted, check account")
        );
      }),
    });
  } catch (e) {
    if (e instanceof ApiError && e.status === 402)
      return fail(
        "Connecting more accounts is temporarily unavailable. Use Share or Download MP4 for now.",
        503,
      );
    return fail(
      "Could not confirm the request. Check your accounts before retrying.",
      502,
    );
  }
}
