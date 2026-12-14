"use client";
import { useState } from "react";
export default function Verify({
  email,
  movies,
  enabled,
}: {
  email: string;
  movies: { id: string; title: string }[];
  enabled: boolean;
}) {
  const [code, set] = useState(""),
    [note, say] = useState(""),
    [busy, wait] = useState(false);
  async function run(send: boolean) {
    wait(true);
    try {
      const r = await fetch("/api/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(send ? { action: "send" } : { code }),
      });
      const d = await r.json();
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
      <a href="/">
        <img width="160" src="/logo.svg" alt="7Stories" />
      </a>
      <form
        className="card p-6 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(false);
        }}
      >
        <h1 className="font-bold text-3xl">Verify your email</h1>
        <p className="break-all">{email}</p>
        {enabled ? (
          <>
            <p>Confirm your address to start creating movies.</p>
            <button
              type="button"
              className="btn btn-ghost"
              disabled={busy}
              onClick={() => run(true)}
            >
              Send verification code
            </button>
            <input
              className="w-full p-3"
              placeholder="6-digit code"
              autoComplete="one-time-code"
              inputMode="numeric"
              pattern="[0-9]{6}"
              required
              value={code}
              onChange={(e) => set(e.target.value)}
            />
            <button className="btn btn-primary" disabled={busy}>
              Verify & enter studio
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
            location.assign("/login");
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
