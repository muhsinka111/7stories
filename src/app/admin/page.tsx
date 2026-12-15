import { getUserFromToken } from "@/lib/supabase";
import { getSessionToken } from "@/lib/session";
import { owner, isOwner } from "@/lib/owner";
import { isSocial, socialUser } from "@/lib/socialSession";
import Verify from "@/components/Verify";
import Admin from "./Admin";
import { notFound, redirect } from "next/navigation";
export const metadata = {
  title: "Owner console | 7Stories",
  robots: { index: false, follow: false },
};
export default async function AdminPage() {
  const token = await getSessionToken();
  const user =
    (await getUserFromToken(token)) ??
    (isSocial(token) ? await socialUser(token, false) : null);
  if (!user) redirect("/login?next=/admin");
  if (!isOwner(user.email)) notFound();
  if (!(await owner()))
    return (
      <Verify
        admin
        email={user.email!}
        movies={[]}
        enabled={!!process.env.EMAIL_FROM && !!process.env.RESEND_API_KEY}
      />
    );
  return <Admin />;
}
