"use client";

import { useState } from "react";
import { useToast } from "@/components/Toast";

export default function AuthForm({ delivery }: { delivery: boolean }) {
  const { toast } = useToast();
  const [mode, setMode] = useState<"login" | "register">("login");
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
        body: JSON.stringify({ email, password }),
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
        next === "/dashboard" || next.startsWith("/dashboard?")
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
          ? "Log in to your 7stories studio."
          : "Verify your email to unlock 50 starter credits and make a 5-second 480p scene for 40 credits with HappyWan Standard and Astra Direct."}
      </p>

      {!delivery && (
        <p className="text-sm mb-4 text-amber-200">
          Email verification is temporarily unavailable. You can sign in to
          download past movies. New projects require a verified email.
        </p>
      )}
      <form onSubmit={submit} className="space-y-4">
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          type="email"
          required
          placeholder="Email"
          className="w-full px-4 py-3"
        />
        <input
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          type="password"
          required
          minLength={mode === "login" ? 1 : 8}
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          placeholder={
            mode === "login" ? "Password" : "Password (8+ characters)"
          }
          className="w-full px-4 py-3"
        />
        <button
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

      {msg && <p className="mt-4 text-sm text-[--accent]">{msg}</p>}

      <button
        onClick={() => setMode(mode === "login" ? "register" : "login")}
        className="mt-5 text-sm text-[--muted] hover:text-[--ink]"
      >
        {mode === "login"
          ? "No account? Create one"
          : "Have an account? Log in"}
      </button>
    </div>
  );
}
