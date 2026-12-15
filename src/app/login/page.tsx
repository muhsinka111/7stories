import { hasSupabase } from "@/lib/supabase";
import Link from "next/link";
import AuthForm from "@/components/AuthForm";

export const metadata = { robots:{index:false,follow:false}, title: "Sign in — 7stories" };

export const dynamic = "force-dynamic";
export default function LoginPage() {
  const enabled = hasSupabase();
  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-6 py-16">
      <Link href="/" className="flex items-center gap-2 mb-8">
        <img src="/logo.svg" width="160" alt="7Stories" />
      </Link>
      {enabled ? (
        <AuthForm delivery={!!(process.env.RESEND_API_KEY&&process.env.EMAIL_FROM)} />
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
