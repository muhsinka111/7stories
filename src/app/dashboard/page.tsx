import type { Metadata } from "next";
import { isOwner, studioSettings } from "@/lib/owner";
import Dashboard from "@/components/Dashboard";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Dashboard — 7stories",
  description:
    "Your storytelling studio. Create and manage brand, company, and family stories built on the seven basic plots.",
};

import { redirect } from "next/navigation";
import { getSessionToken } from "@/lib/session";
import { getUserFromToken } from "@/lib/supabase";
import { pool } from "@/lib/movies";
import { isSocial, socialUser } from "@/lib/socialSession";
import Verify from "@/components/Verify";
export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const token = await getSessionToken();
  const pending = isSocial(token) ? await socialUser(token, false) : null;
  if (pending)
    return (
      <Verify
        email={pending.email}
        movies={[]}
        enabled={!!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM)}
      />
    );
  const u = await getUserFromToken(token);
  if (!u) {
    const query = new URLSearchParams();
    for (const [k, v] of Object.entries(await searchParams))
      if (typeof v === "string") query.set(k, v);
    redirect(
      "/login?next=" +
        encodeURIComponent("/dashboard" + (query.size ? "?" + query : "")),
    );
  }
  if (
    !(
      await pool.query(
        "select 1 from seven.verified_emails where user_id=$1 and email=$2",
        [u.id, u.email],
      )
    ).rows.length
  ) {
    const { rows } = await pool.query(
      "select id,payload->'story'->>'title' as title from seven.renders join seven.movies using(id) where owner_id=$1 and cost>0 order by seven.renders.created_at desc",
      [u.id],
    );
    return (
      <Verify
        email={u.email || ""}
        movies={rows}
        enabled={!!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM)}
      />
    );
  }
  return (
    <Dashboard
      admin={isOwner(u.email)}
      notice={(await studioSettings()).notice}
    />
  );
}
