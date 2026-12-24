"use client";
import { useEffect, useRef, useState } from "react";
// A film card that plays its short, muted preview clip while it is on screen.
// The preview is a small 640px clip; the full film only loads on the watch page.
export default function FilmCard({
  href, title, genre, seconds, thumb, preview, kind, large = false,
}: {
  href: string; title: string; genre: string; seconds: number;
  thumb: string; preview?: string; kind: string; large?: boolean;
}) {
  const box = useRef<HTMLAnchorElement>(null);
  const vid = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const el = box.current, v = vid.current;
    if (!el || !v || !preview || typeof IntersectionObserver === "undefined") return;
    v.muted = true;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          if (!v.getAttribute("src")) v.src = preview;
          v.play().catch(() => {});
        } else v.pause();
      },
      { threshold: 0.4, rootMargin: "120px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [preview]);
  return (
    <a ref={box} href={href} className={"sxCard" + (large ? " sxCardLg" : "")}>
      <figure>
        <img src={thumb} alt={title} loading="lazy" decoding="async" />
        {preview && (
          <video
            ref={vid}
            muted
            loop
            playsInline
            preload="none"
            aria-hidden="true"
            className={playing ? "on" : ""}
            onPlaying={() => setPlaying(true)}
          />
        )}
        <span>{kind === "full" ? "Film" : "Short"} · {seconds}s</span>
      </figure>
      <strong>{title}</strong>
      <small>{genre === "Ads" ? "Ad & Commercial" : genre}</small>
    </a>
  );
}
