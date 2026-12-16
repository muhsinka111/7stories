"use client";
import { useRef } from "react";
// A film poster that previews the clip, muted, on hover or focus.
export default function FilmCard({
  href, title, genre, seconds, poster, video, kind, large = false,
}: {
  href: string; title: string; genre: string; seconds: number;
  poster: string; video: string; kind: string; large?: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const play = () => {
    const v = ref.current;
    if (!v) return;
    if (!v.src) v.src = video;
    v.play().catch(() => {});
  };
  const stop = () => ref.current?.pause();
  return (
    <a
      href={href}
      className={"hwCard" + (large ? " hwLarge" : "")}
      onMouseEnter={play}
      onMouseLeave={stop}
      onFocus={play}
      onBlur={stop}
    >
      <figure>
        <img src={poster} alt="" loading="lazy" />
        <video ref={ref} muted loop playsInline preload="none" poster={poster} />
        <span>
          {kind === "full" ? "Full film" : "Short"} · {seconds}s
        </span>
      </figure>
      <strong>{title}</strong>
      <small>{genre}</small>
    </a>
  );
}
