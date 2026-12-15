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
          src="/films/reveal.webp"
          alt="Seven Cola concept"
        />
        <h2 className="font-semibold text-2xl">What will your movie cost?</h2>
        <p className="my-3">
          Choose a model, a quality and a length to see the price. Movie and
          Pro make films up to ten minutes; Seedance, Kling, PixVerse, Hailuo
          and Grok make films up to two minutes. Every style costs the same, and
          sound is included.
        </p>
        <p>
          Your first $2.50 is free. It covers a five-second preview for $2.00,
          leaving $0.50. Six seconds costs $2.40.
        </p>
      </article>
      <div>
        <Quote
          starter
          balance={50}
          settings={s}
          change={set}
          disabled={false}
        />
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
