"use client";

import { useState } from "react";
import { useToast } from "@/components/Toast";

export default function AuthForm({
  social,
  problem,
  delivery,
  open,
  register,
  admin,
}: {
  social: { apple: boolean; google: boolean };
  problem?: string;
  delivery: boolean;
  open: boolean;
  register: boolean;
  admin: boolean;
}) {
  const { toast } = useToast();
  const [mode, setMode] = useState<"login" | "register">(
    register && open ? "register" : "login",
  );
  const [visible, reveal] = useState(false);
  const [remember, setRemember] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      setMsg(null);
      const url = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, remember }),
      });
      const data = await res.json();
      setBusy(false);
      if (!res.ok) {
        toast(data.error || "Something went wrong.", "error");
        setMsg(data.error || "Something went wrong.");
        return;
      }
      if (data.needsConfirmation) {
        toast("Check your email to confirm your account.", "info");
        setMsg("Check your email to confirm your account, then log in.");
        return;
      }
      toast(
        mode === "login"
          ? "Welcome back!"
          : "Account created — welcome to 7stories!",
      );
      const next = new URLSearchParams(location.search).get("next") || "";
      location.assign(
        next === "/admin" ||
          next === "/dashboard" ||
          next.startsWith("/dashboard?") ||
          /^\/(projects|script-generator)(\/[0-9a-f-]{36})?(\?[\w=&%-]*)?$/i.test(next)
          ? next
          : "/dashboard",
      );
    } catch {
      setMsg("Could not reach 7Stories. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-sm w-full mx-auto card p-8">
      <h1 className="text-2xl font-black mb-1">
        {mode === "login" ? "Welcome back" : "Create your account"}
      </h1>
      <p className="text-sm text-[--muted] mb-6">
        {mode === "login"
          ? admin
            ? "Sign in with the owner email and confirm your access by email."
            : "Sign in to your 7Stories studio."
          : "Verify your email to unlock $2.50 free and make a 5-second 480p movie for $2.00."}
      </p>

      {problem && (
        <p role="alert" className="text-sm text-amber-200 mb-4">
          {problem === "unavailable"
            ? "This sign-in option is unavailable. Please use email."
            : problem === "paused"
              ? "New accounts are paused."
              : problem === "different"
                ? "This sign-in method is linked to a different account. Use your original sign-in method."
                : problem === "email"
                  ? "A verified email address is required."
                  : problem === "cancelled"
                    ? "Sign-in cancelled."
                    : "Sign-in could not be completed. Try again or use email."}
        </p>
      )}
      {(social.google || social.apple) && (
        <div className="space-y-3 mb-4">
          {(["google", "apple"] as const).map(
            (p) =>
              social[p] && (
                <button
                  key={p}
                  type="button"
                  disabled={busy}
                  className="w-full rounded-xl flex items-center justify-center gap-3 font-semibold py-3 text-sm"
                  style={{
                    background: p === "google" ? "#fff" : "#000",
                    color: p === "google" ? "#1f1f1f" : "#fff",
                    border: "1px solid #777",
                  }}
                  onClick={() => {
                    const next =
                      new URLSearchParams(location.search).get("next") ||
                      "/dashboard";
                    location.assign(
                      "/api/auth/" + p + "?next=" + encodeURIComponent(next),
                    );
                  }}
                >
                  {p === "google" ? (
                    <svg
                      viewBox="0 0 24 24"
                      width="19"
                      height="19"
                      aria-hidden="true"
                    >
                      <path
                        fill="#4285f4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5 5 0 0 1-2.2 3.32v2.76h3.57c2.09-1.92 3.27-4.75 3.27-8.09Z"
                      />
                      <path
                        fill="#34a853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.76c-.98.66-2.24 1.05-3.71 1.05a6.6 6.6 0 0 1-6.15-4.55H2.16v2.84A11 11 0 0 0 12 23Z"
                      />
                      <path
                        fill="#fbbc05"
                        d="M5.85 14.08a6.6 6.6 0 0 1 0-4.16V7.08H2.16a11 11 0 0 0 0 9.84Z"
                      />
                      <path
                        fill="#ea4335"
                        d="M12 5.37c1.62 0 3.07.56 4.21 1.65l3.15-3.15A10.55 10.55 0 0 0 12 1a11 11 0 0 0-9.84 6.08l3.69 2.84A6.6 6.6 0 0 1 12 5.37Z"
                      />
                    </svg>
                  ) : (
                    <svg
                      width="19"
                      height="19"
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                    >
                      <path d="M17.1 0c.2 2.8-2.1 5.6-5 5.5C11.9 2.7 14.5.3 17.1 0ZM21.6 8.1c-4 2.6-3.5 8 .6 9.6-1.2 3.1-3.4 6.3-5.4 6.3-1.6 0-2.4-1.1-4.4-1.1S9.5 24 8 24C5 24 1.8 17.6 1.8 13.1c0-4 2.6-7 6.1-7 1.8 0 3.1 1.1 4.4 1.1 1.2 0 2.8-1.2 4.8-1.2 1.8 0 3.4.7 4.5 2.1Z" />
                    </svg>
                  )}
                  Continue with {p === "google" ? "Google" : "Apple"}
                </button>
              ),
          )}
          <p className="text-xs text-center opacity-75">
            Or continue with email
          </p>
        </div>
      )}
      {!delivery && (
        <p className="text-sm mb-4 text-amber-200">
          Email verification is temporarily unavailable. You can sign in to
          download past movies. New projects require a verified email.
        </p>
      )}
      <form
        onSubmit={submit}
        method="post"
        action={mode === "login" ? "/login" : "/login?mode=register"}
        name={mode === "login" ? "login" : "signup"}
        className="space-y-4"
      >
        <input
          id="email"
          name="email"
          autoComplete={mode === "login" ? "username email" : "email"}
          inputMode="email"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-label="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          type="email"
          required
          placeholder="Email"
          className="w-full px-4 py-3"
        />
        <input
          id="password"
          name="password"
          aria-label="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          type={visible ? "text" : "password"}
          maxLength={256}
          required
          minLength={mode === "login" ? 1 : 8}
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          placeholder={
            mode === "login" ? "Password" : "Password (8+ characters)"
          }
          className="w-full px-4 py-3"
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={visible}
            onChange={(e) => reveal(e.target.checked)}
          />
          Show password
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="remember"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
          />
          Remember me
        </label>
        <button
          type="submit"
          disabled={busy}
          className="btn btn-primary w-full justify-center disabled:opacity-60"
        >
          {busy
            ? "Please wait…"
            : mode === "login"
              ? "Log in"
              : "Create account"}
        </button>
      </form>

      {msg && (
        <p role="alert" className="mt-4 text-sm text-[--accent]">
          {msg}
        </p>
      )}

      {open ? (
        <button
          disabled={busy}
          onClick={() => {
            reveal(false);
            setMsg(null);
            setPassword("");
            setMode(mode === "login" ? "register" : "login");
          }}
          className="mt-5 text-sm text-[--muted] hover:text-[--ink]"
        >
          {mode === "login"
            ? "No account? Create one"
            : "Have an account? Log in"}
        </button>
      ) : (
        <p className="mt-4">
          New accounts are paused. Existing members can sign in.
        </p>
      )}
    </div>
  );
}
