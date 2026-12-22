"use client";
import { useEffect, useRef, useState } from "react";
import type { ModelSample } from "@/lib/showcase";

export type ModelCardData = {
  key: string;
  label: string;
  maker: string;
  best: string;
  // Price of a 10-second movie at each quality the model offers, e.g. ["720p", "$4.04"].
  prices: [string, string][];
  sample?: ModelSample;
};
const make = (key: string) => "/dashboard?create=video&videoModel=" + key;

// One model: its sample clip plays muted while on screen, with the model's name under it.
function ModelCard({ m, open }: { m: ModelCardData; open: (m: ModelCardData) => void }) {
  const box = useRef<HTMLAnchorElement>(null);
  const vid = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const preview = m.sample?.preview;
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
    <a
      ref={box}
      href={make(m.key)}
      className="sxCard sxModel"
      onClick={(e) => {
        if (!m.sample) return;
        e.preventDefault();
        open(m);
      }}
    >
      <figure>
        {m.sample ? (
          <>
            <img src={m.sample.thumb} alt="" loading="lazy" decoding="async" />
            {preview && (
              <video ref={vid} muted loop playsInline preload="none" aria-hidden="true"
                className={playing ? "on" : ""} onPlaying={() => setPlaying(true)} />
            )}
            <span>▶ {m.sample.seconds}s sample</span>
          </>
        ) : (
          <div className="sxModelTitle" aria-hidden="true">
            <em>{m.maker}</em>
            <b>{m.label}</b>
          </div>
        )}
      </figure>
      <strong>{m.label}</strong>
      <small>{m.maker} · 10s from {m.prices[0][1]}</small>
    </a>
  );
}

export default function ModelRow({ models }: { models: ModelCardData[] }) {
  const [shown, setShown] = useState<ModelCardData | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (shown && !d.open) d.showModal();
    if (!shown && d.open) d.close();
  }, [shown]);
  return (
    <section className="sxRow sxModels" id="models">
      <div className="sxRowHead">
        <h2>Choose your model</h2>
        <span>{models.length} models</span>
      </div>
      <p className="sxModelsLede">
        Tap a model to watch its sample, then make your movie with it. Prices are for a 10-second movie with sound.
      </p>
      <div className="sxRail">
        {models.map((m) => <ModelCard key={m.key} m={m} open={setShown} />)}
      </div>
      <dialog ref={dialog} className="sxPlayer" onClose={() => setShown(null)}
        onClick={(e) => { if (e.target === e.currentTarget) setShown(null); }}>
        {shown?.sample && (
          <div className="sxPlayerBox">
            <button type="button" className="sxPlayerX" aria-label="Close" onClick={() => setShown(null)}>×</button>
            <video key={shown.key} src={shown.sample.video} poster={shown.sample.thumb} controls autoPlay playsInline
              className={shown.sample.portrait ? "tall" : ""} />
            <div className="sxPlayerInfo">
              <div>
                <h3>{shown.label}</h3>
                <p>{shown.maker} · {shown.best}</p>
                <ul>
                  {shown.prices.map(([q, p]) => <li key={q}><b>{p}</b> 10s at {q}</li>)}
                </ul>
              </div>
              <a className="sxBtn" href={make(shown.key)}>Make a movie with {shown.label}</a>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
