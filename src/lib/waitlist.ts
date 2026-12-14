import { getSupabaseAdmin, hasSupabase } from "./supabase";
export async function recordWaitlist(email: string) {
  if (!hasSupabase()) return false;
  const { error } = await getSupabaseAdmin().from("waitlist").insert({ email });
  return !error || error.code === "23505";
}
