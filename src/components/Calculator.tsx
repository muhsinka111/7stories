"use client";
import { useState } from "react";
import Quote from "./Quote";
export default function Calculator() {
  const [s, set] = useState({
    assetMode: "video",
    model: "direct",
    videoModel: "happywan",
    resolution: "480p",
    duration: 5,
  });
  return (
    <section className="grid md:grid-cols-2 gap-6 mb-10">
      <article>
        <img
          className="rounded-2xl w-full aspect-video object-cover mb-5"
          src="/films/orbit.webp"
          alt="Watch commercial"
        />
        <h2 className="font-semibold text-2xl">What will your movie cost?</h2>
        <p className="my-3">
          Try a short scene at 480p. Choose HD for a social post or Full HD for
          a product close-up. Sound is included.
        </p>
        <p>
          20 credits = $1. Your first 50 credits cover a five-second HappyWan
          preview with Astra Direct.
        </p>
      </article>
      <div>
        <Quote settings={s} change={set} disabled={false} />
        <a
          className="btn btn-primary w-full mt-4 justify-center"
          href={
            "/dashboard?create=video&" +
            new URLSearchParams({ ...s, duration: String(s.duration) })
          }
        >
          Use these settings →
        </a>
      </div>
    </section>
  );
}
