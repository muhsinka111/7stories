import { getSupabaseAdmin } from "./supabase";
export async function reserve(uid: string, amount: number) {
  const { data, error } = await getSupabaseAdmin().rpc("reserve_render", {
    uid,
    amount,
  });
  if (error) throw Error("Reservation unavailable");
  return data as string | null;
}
export async function finish(uid: string, rid: string, charge: number) {
  const { data, error } = await getSupabaseAdmin().rpc("finish_render", {
    uid,
    rid,
    charge,
  });
  if (error || data === null) throw Error("Settlement unavailable");
  return Number(data);
}
