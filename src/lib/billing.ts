import { pool } from "./movies";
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
// True until the account has a movie that is rendering or was paid for.
// Failed movies (charged 0) and script-only orders don't use up the offer.
export async function firstMovieFor(uid: string) {
  const { rows } = await pool.query(
    `select not exists(
       select 1 from seven.renders where owner_id=$1 and
       (cost is null or (cost>0 and coalesce((payload->>'motion')::numeric,0)>0))
     ) as first`,
    [uid],
  );
  return Boolean(rows[0]?.first);
}
