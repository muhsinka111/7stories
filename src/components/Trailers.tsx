"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Play, X } from "lucide-react";
import trailers from "@/lib/trailers.json";

export default function Trailers({
  onOpenChange,
}: {
  onOpenChange: (open: boolean) => void;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [active, setActive] = useState<(typeof trailers)[number] | null>(null);

  function move(direction: number) {
    const row = rail.current!;
    const end = row.scrollWidth - row.clientWidth;
    const step =
      row.children[1].getBoundingClientRect().left -
      row.children[0].getBoundingClientRect().left;
    const left =
      direction > 0 && row.scrollLeft >= end - 1
        ? 0
        : direction < 0 && row.scrollLeft <= 1
          ? end
          : row.scrollLeft + direction * step;
    row.scrollTo({ left });
  }

  return (
    <section id="trailers" aria-label="Official trailers">
      <div className="galleryTop">
        <h2>Official trailers</h2>
        <div>
          <button aria-label="Previous trailers" onClick={() => move(-1)}>
            <ArrowLeft />
          </button>
          <button aria-label="Next trailers" onClick={() => move(1)}>
            <ArrowRight />
          </button>
        </div>
      </div>
      <div className="trailerRail" ref={rail}>
        {trailers.map((film) => (
          <button
            key={film.id}
            aria-label={"Play trailer for " + film.title}
            onClick={() => {
              setActive(film);
              onOpenChange(true);
              dialog.current?.showModal();
            }}
          >
            <span>
              <Image
                src={"/trailers/" + film.id + ".webp"}
                alt={film.title + " official trailer from " + film.studio}
                fill
                unoptimized
              />
              <Play fill="white" />
            </span>
            <strong>{film.title}</strong>
            <small>{film.studio} · YouTube</small>
          </button>
        ))}
      </div>
      <dialog
        ref={dialog}
        aria-label={active?.title}
        onClose={() => {
          setActive(null);
          onOpenChange(false);
        }}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        {active && (
          <div>
            <div className="previewFoot">
              <h2>{active.title}</h2>
              <button
                aria-label="Close trailer"
                onClick={() => dialog.current?.close()}
              >
                <X />
              </button>
            </div>
            <iframe
              title={active.title + " official trailer"}
              src={
                "https://www.youtube-nocookie.com/embed/" +
                active.id +
                "?autoplay=1&playsinline=1&rel=0"
              }
              referrerPolicy="strict-origin-when-cross-origin"
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
            />
            <div className="previewFoot">
              <a href={active.source} target="_blank" rel="noopener noreferrer">
                {active.studio}
                <ArrowUpRight />
              </a>
              <a
                href={"https://www.youtube.com/watch?v=" + active.id}
                target="_blank"
                rel="noopener noreferrer"
              >
                Watch on YouTube
                <ArrowUpRight />
              </a>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
