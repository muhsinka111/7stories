"use client";
import { useEffect, useState } from "react";
import { useToast } from "./Toast";
export function useBookmarks(enabled = true) {
  const [ids, set] = useState<string[]>([]),
    [guest, local] = useState<boolean>(),
    [busy, wait] = useState(false);
  const { toast } = useToast();
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    fetch("/api/bookmarks", { cache: "no-store" })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((data) => {
        if (!active) return;
        const list = data.guest
          ? JSON.parse(localStorage.getItem("seven.saved") || "[]")
          : data.ids;
        set(Array.isArray(list) ? list : []);
        local(!!data.guest);
      })
      .catch(() =>
        toast("Could not load bookmarks. Refresh to try again.", "error"),
      );
    return () => {
      active = false;
    };
  }, [enabled, toast]);
  async function change(id: string) {
    const saved = !ids.includes(id),
      next = saved ? [...ids, id] : ids.filter((x) => x !== id);
    wait(true);
    try {
      if (guest) localStorage.setItem("seven.saved", JSON.stringify(next));
      else {
        const r = await fetch("/api/bookmarks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, saved }),
        });
        if (!r.ok) throw Error();
      }
      set(next);
    } catch {
      toast("Unable to update this bookmark.", "error");
    } finally {
      wait(false);
    }
  }
  return { ids, guest, change, disabled: busy || guest === undefined };
}
