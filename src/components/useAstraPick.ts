"use client";
import { useEffect, useState } from "react";
import { astraPick, videoModels } from "@/lib/rates";

// The model Astra chooses for a brief. The quick rules answer at once; Astra
// then reads the brief itself once the customer pauses typing.
export function useAstraPick(
  brief: string,
  length: number,
  media: boolean,
  active: boolean,
) {
  const quick = astraPick(brief, length, media);
  const key = media + "\n" + brief.trim();
  const [read, setRead] = useState<{ key: string; model: string; reason: string }>();
  useEffect(() => {
    if (!active || brief.trim().length < 12) return;
    const stop = new AbortController();
    const wait = setTimeout(() => {
      fetch("/api/astra", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ brief, length, media }),
        signal: stop.signal,
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d && Object.hasOwn(videoModels, d.model))
            setRead({ key, model: d.model, reason: d.reason || "" });
        })
        .catch(() => {});
    }, 900);
    return () => {
      clearTimeout(wait);
      stop.abort();
    };
    // Length only matters for fitting; it is checked below without a new read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, active]);
  const m = read?.key === key ? videoModels[read.model] : undefined;
  return m && (!m.textOnly || length <= m.max)
    ? { model: read!.model, reason: read!.reason }
    : { model: quick, reason: "" };
}
