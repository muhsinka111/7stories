"use client";
import Link from "next/link";
import Image from "next/image";
import { useState, useEffect, useEffectEvent } from "react";
export default function Verify({
  admin = false,
  email,
  movies,
  enabled,
}: {
  admin?: boolean;
  email: string;
  movies: { id: string; title: string }[];
  enabled: boolean;
}) {
  const [code, set] = useState(""),
    [note, say] = useState(""),
    [busy, wait] = useState(false);
  const [seconds, count] = useState(0);
  const sendInitial = useEffectEvent(() => void run(true));
  useEffect(() => {
    if (!enabled) return;
    const timer = setTimeout(sendInitial, 100);
    return () => clearTimeout(timer);
  }, [enabled]);
  useEffect(() => {
    if (seconds > 0) {
      const t = setTimeout(() => count(seconds - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [seconds]);
  async function run(send: boolean) {
    if (busy) return;
    if (send) say("Sending your code…");
    wait(true);
    try {
      const r = await fetch("/api/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(send ? { action: "send" } : { code }),
      });
      const d = await r.json();
      if (d.sent) count(60);
      if (d.verified) location.reload();
      else
        say(
          d.error ||
            "Check your inbox and spam folder. The code expires in 10 minutes.",
        );
    } catch {
      say("Connection failed. Please try again.");
    } finally {
      wait(false);
    }
  }
  return (
    <main className="mx-auto max-w-lg p-6 py-16 space-y-5">
      <Link href="/">
        <Image
          width={160}
          height={46}
          style={{ height: "auto" }}
          src="/logo.svg"
          alt="7Stories"
        />
      </Link>
      <form
        className="card p-6 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(false);
        }}
      >
        <h1 className="font-bold text-3xl">
          {admin ? "Confirm owner access" : "Verify your email"}
        </h1>
        <p className="break-all">{email}</p>
        {enabled ? (
          <>
            <p>
              {admin
                ? "Enter your email code to unlock admin tools for 30 minutes."
                : "Enter the code to unlock your movie studio."}
            </p>
            <button
              type="button"
              className="btn btn-ghost"
              disabled={busy || seconds > 0}
              onClick={() => run(true)}
            >
              {seconds
                ? "Resend in " + seconds + "s"
                : "Resend verification code"}
            </button>
            <input
              className="w-full p-3"
              placeholder="6-digit code"
              autoComplete="one-time-code"
              inputMode="numeric"
              pattern="[0-9]{6}"
              required
              maxLength={6}
              value={code}
              onChange={(e) => set(e.target.value)}
            />
            <button className="btn btn-primary" disabled={busy}>
              {admin ? "Unlock owner console" : "Verify & enter studio"}
            </button>
            <p role="status">{note}</p>
          </>
        ) : (
          <p>
            Email delivery is unavailable. Movie creation is locked until you
            can verify your address. Please return later.
          </p>
        )}
        <button
          className="block underline"
          type="button"
          onClick={async () => {
            await fetch("/api/auth/logout", { method: "POST" });
            location.replace("/login");
          }}
        >
          Sign out
        </button>
      </form>
      {movies.map((m) => (
        <a
          key={m.id}
          className="btn btn-ghost"
          href={"/api/movie?download=1&id=" + m.id}
        >
          Download {m.title || "movie"} ↓
        </a>
      ))}
    </main>
  );
}
