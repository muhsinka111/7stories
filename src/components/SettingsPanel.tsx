"use client";

import { useEffect, useState } from "react";
import { money } from "@/lib/rates";

export default function SettingsPanel() {
  const [user, setUser] = useState<{ id: string; email: string } | null>(null);
  const [credits, setCredits] = useState<number | null>(null);
  const [plan, setPlan] = useState("free");

  useEffect(() => {
    fetch("/api/me")
      .then((r) => r.json())
      .then((d) => {
        setUser(d.user ?? null);
        setCredits(d.credits ?? null);
        setPlan(d.plan ?? "free");
      })
      .catch(() => setUser(null));
  }, []);

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto card p-8 mt-10 text-center">
        <div className="text-4xl mb-4">🔐</div>
        <h2 className="text-2xl font-black mb-2">Log in to manage your settings</h2>
        <p className="text-[--muted]">
          Create a free account to save your work, upload documents, and unlock your plan.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl">
      <h2 className="text-3xl font-black tracking-tight mb-1">Settings</h2>
      <p className="text-[--muted] mb-8">Manage your account and plan.</p>

      {/* Account */}
      <div className="card p-6 mb-6">
        <h3 className="font-bold mb-4">Account</h3>
        <div className="flex items-center justify-between border-b border-[--border] pb-3 mb-3">
          <span className="text-[--muted]">Email</span>
          <span className="font-medium">{user.email}</span>
        </div>
        <div className="flex items-center justify-between border-b border-[--border] pb-3 mb-3">
          <span className="text-[--muted]">Plan</span>
          <span className="chip capitalize">{plan}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[--muted]">Balance</span>
          <span className="font-semibold">{credits == null ? "—" : money(credits)}</span>
        </div>
      </div>

      <button className="btn btn-ghost mb-6" onClick={async()=>{await fetch("/api/auth/logout",{method:"POST"});location.assign("/login")}}>Sign out</button>
      <div className="card p-6">
        <h3 className="font-bold mb-2">Balance & plan</h3>
        <p className="text-sm text-[--muted] mb-4">
          Every video shows its price before you make it. Add funds whenever
          you need them with a one-time purchase.
        </p>
        <a href="/dashboard?tab=billing" className="btn btn-primary justify-center w-full md:w-auto">
          View billing & add funds
        </a>
      </div>
    </div>
  );
}
