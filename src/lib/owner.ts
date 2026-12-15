import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getSessionToken } from "./session";
import { getVerifiedUser } from "./supabase";
import { pool } from "./movies";
export const isOwner = (email?: string) =>
  !!email &&
  email.toLowerCase() === process.env.ADMIN_EMAIL?.trim().toLowerCase();
export async function studioSettings() {
  return (
    await pool.query(
      "select registrations,notice,revision from seven.studio_settings where singleton",
    )
  ).rows[0];
}
function seal(token: string, expires: number) {
  const secret =
    process.env.SUPABASE_REST_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw Error("Missing session key");
  return createHmac("sha256", secret)
    .update(JSON.stringify(["admin", token, expires]))
    .digest("hex");
}
export async function unlock(token: string) {
  const expires = Date.now() + 1800000;
  (await cookies()).set("owner_check", expires + "." + seal(token, expires), {
    path: "/",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 1800,
  });
}
export async function owner() {
  const token = await getSessionToken();
  if (!token) return null;
  const [time, proof] = (
    (await cookies()).get("owner_check")?.value || ""
  ).split(".");
  if (
    !(Number(time) > Date.now()) ||
    !/^[a-f0-9]{64}$/.test(proof) ||
    !timingSafeEqual(Buffer.from(proof), Buffer.from(seal(token, Number(time))))
  )
    return null;
  const user = await getVerifiedUser(token);
  return isOwner(user?.email) ? user : null;
}
