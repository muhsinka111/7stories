import { getUserFromToken } from "@/lib/supabase";
import { getSessionToken } from "@/lib/session";
import { owner, isOwner } from "@/lib/owner";
import { isSocial, socialUser } from "@/lib/socialSession";
import { notFound, redirect } from "next/navigation";
import { hfCost } from "@/lib/higgsfield";
import { qualities, videoModels } from "@/lib/rates";
import Films from "./Films";
import "../admin.css";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Showcase films | 7Stories",
  robots: { index: false, follow: false },
};
export default async function FilmsPage() {
  const token = await getSessionToken();
  const user =
    (await getUserFromToken(token)) ??
    (isSocial(token) ? await socialUser(token, false) : null);
  if (!user) redirect("/login?next=/admin/films");
  if (!isOwner(user.email)) notFound();
  // Owner access is confirmed with an email code on /admin (valid 30 minutes).
  if (!(await owner())) redirect("/admin");
  // What Higgsfield charges for a 30-second sample, by model and quality.
  const costs = Object.fromEntries(
    Object.keys(videoModels).map((key) => [
      key,
      Object.fromEntries(qualities.map((q) => [q, hfCost(key, q, 30)])),
    ]),
  );
  return <Films costs={costs} />;
}
