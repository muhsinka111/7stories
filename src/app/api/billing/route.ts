import { pool } from "@/lib/movies";
import { getSessionToken } from "@/lib/session";
import { getUserFromToken } from "@/lib/supabase";
import { checkoutEnabled } from "@/lib/checkout";
import { cleanMovieTitle } from "@/lib/movieTitle";

export async function GET() {
  const u = await getUserFromToken(await getSessionToken());
  if (!u) return Response.json({ error: "unauthorized" }, { status: 401 });
  const {
    rows: [account],
  } = await pool.query(
    `select credits::float as balance,plan,
 (select coalesce(sum(held),0)::int from seven.renders where owner_id=$1 and cost is null) as reserved,
 (select coalesce(sum(cost),0)::int from seven.renders where owner_id=$1 and created_at>=date_trunc('month',now())) as spent
 from seven.profiles where id=$1`,
    [u.id],
  );
  const { rows: history } = await pool.query(
    `
 select id,created_at,payload->'story'->>'title' as label, payload->'story'->>'hook' as hook,
 case when cost is null then 'reserved' when cost=0 then 'no charge' else 'used' end as status,
 -coalesce(cost,held) as cents from seven.renders where owner_id=$1
 union all
 select id,created_at,'Balance top-up',null::text,status,(amount_usd*100)::int from seven.purchases where user_id=$1
 union all
 select id,created_at,'Balance adjustment',null::text,'adjusted',(changes->>'delta')::int*5 from seven.owner_log
 where target=$1 and (changes->>'delta')::int<>0
 order by created_at desc limit 100`,
    [u.id],
  );
  for (const row of history) {
    if (row.label !== "Balance top-up" && row.label !== "Balance adjustment")
      row.label = row.label || row.hook ? cleanMovieTitle(row.label, row.hook) : "Studio generation";
    delete row.hook;
  }
  return Response.json(
    { account, history, checkout: checkoutEnabled() },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
