"use client";
import { useEffect, useRef, useState } from "react";

export type HeroSlide = { id: string; title: string; genre: string; path: string; video: string; poster: string };

// The home page hero: the featured films play one after another, each linked to its page.
// With no films it plays the studio reel.
export default function HeroSlider({ slides }: { slides: HeroSlide[] }) {
  const [at, setAt] = useState(0);
  const videos = useRef<(HTMLVideoElement | null)[]>([]);
  const n = slides.length;

  useEffect(() => {
    videos.current.forEach((v, i) => {
      if (!v) return;
      if (i === at) {
        v.currentTime = 0;
        v.play().catch(() => {});
      } else v.pause();
    });
    if (n < 2) return;
    const t = setTimeout(() => setAt((a) => (a + 1) % n), at === 0 ? 15000 : 9000);
    return () => clearTimeout(t);
  }, [at, n]);

  if (!n)
    return (
      <>
        <video autoPlay muted loop playsInline preload="auto" poster="/showcase/hero.jpg" src="/showcase/hero.mp4" aria-hidden="true" />
        <div className="sxHeroShade" />
      </>
    );

  const s = slides[at];
  return (
    <>
      {slides.map((f, i) => (
        <video
          key={f.id}
          ref={(el) => { videos.current[i] = el; }}
          className={i === at ? "sxSlide on" : "sxSlide"}
          autoPlay={i === 0}
          muted loop playsInline
          preload={i === 0 ? "auto" : "metadata"}
          poster={f.poster}
          src={f.video}
          aria-hidden="true"
        />
      ))}
      <div className="sxHeroShade" />
      <div className="sxNowShowing">
        <a href={s.path}>
          <span>{at === 0 ? "Now showing" : "Featured film"}</span>
          <b>{s.title}</b>
          <i>A {s.genre.toLowerCase()} made on 7Stories · Watch the film →</i>
        </a>
        {n > 1 && (
          <div className="sxDots">
            <button type="button" aria-label="Previous film" onClick={() => setAt((at - 1 + n) % n)}>‹</button>
            {slides.map((f, i) => (
              <button key={f.id} type="button" aria-label={"Show " + f.title} className={i === at ? "on" : ""} onClick={() => setAt(i)} />
            ))}
            <button type="button" aria-label="Next film" onClick={() => setAt((at + 1) % n)}>›</button>
          </div>
        )}
      </div>
    </>
  );
}
