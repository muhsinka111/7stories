import "@fontsource/fraunces/700.css";
import { hasSupabase } from "@/lib/supabase";
import { studioSettings } from "@/lib/owner";
import Link from "next/link";
import Logo from "@/components/Logo";
import { enabled as providers } from "@/lib/signin";
import AuthForm from "@/components/AuthForm";
import { redirect } from "next/navigation";
import { getSessionToken } from "@/lib/session";
import { getUserFromToken } from "@/lib/supabase";

export const metadata = {
  robots: { index: false, follow: false },
  title: "Sign in — 7stories",
};

export const dynamic = "force-dynamic";
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; next?: string; error?: string }>;
}) {
  const params = await searchParams;
  // Already signed in: skip the sign-in page.
  if (hasSupabase() && !params.error) {
    const user = await getUserFromToken(await getSessionToken()).catch(
      () => null,
    );
    if (user) {
      const next = params.next || "";
      redirect(
        next === "/admin" ||
          next === "/dashboard" ||
          next.startsWith("/dashboard?") ||
          /^\/(projects|script-generator)(\/[0-9a-f-]{36})?(\?[\w=&%-]*)?$/i.test(next)
          ? next
          : "/dashboard",
      );
    }
  }
  const admin = params.next === "/admin";
  const open =
    admin || !hasSupabase() || (await studioSettings()).registrations;
  const enabled = hasSupabase();
  return (
    <main className="authPage min-h-screen flex flex-col items-center justify-center px-6 py-16">
      <Link href="/" className="flex items-center gap-2 mb-8">
        <Logo size={36} />
      </Link>
      {enabled ? (
        <AuthForm
          social={providers()}
          problem={params.error}
          admin={admin}
          open={open}
          register={params.mode === "register"}
          delivery={!!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM)}
        />
      ) : (
        <div className="card p-8 text-center">
          <h1>Sign-in is not configured yet</h1>
          <p className="my-4">
            You can still save story drafts on this device.
          </p>
          <Link className="btn btn-primary" href="/dashboard">
            Open workspace
          </Link>
        </div>
      )}
      <Link href="/" className="mt-8 text-sm text-[--muted] hover:text-[--ink]">
        ← Back to home
      </Link>
    </main>
  );
}
