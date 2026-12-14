import Link from "next/link";
import AuthForm from "@/components/AuthForm";

export const metadata = { title: "Sign in — 7stories" };

export const dynamic = "force-dynamic";
export default function LoginPage() {
  const enabled = !!(
    process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
  );
  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-6 py-16">
      <Link href="/" className="flex items-center gap-2 mb-8">
        <img src="/logo-icon.svg" alt="" width="36" />
        <span className="text-lg font-bold tracking-tight">7stories</span>
      </Link>
      {enabled ? (
        <AuthForm />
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
