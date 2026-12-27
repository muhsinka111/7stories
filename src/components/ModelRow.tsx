"use client";
import { useEffect, useRef, useState } from "react";
import type { ModelSample } from "@/lib/showcase";
import { modelHref } from "@/lib/modelSlugs";

export type ModelCardData = {
  key: string;
  label: string;
  maker: string;
  best: string;
  // The maker's logo in /models and its brand color, for the card's accents.
  logo: string;
  color: string;
  // Price of a 10-second movie at each quality the model offers, e.g. ["720p", "$4.04"].
  prices: [string, string][];
  sample?: ModelSample;
  // Just added to the site.
  fresh?: boolean;
};
const make = (key: string) => "/dashboard?create=video&videoModel=" + key;

// One model: logo and name, its sample clip (muted while on screen), then "Make it yours".
function ModelCard({ m, open }: { m: ModelCardData; open: (m: ModelCardData) => void }) {
  const box = useRef<HTMLElement>(null);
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
    <article ref={box} className="sxModel" style={{ "--brand": m.color } as React.CSSProperties}>
      <header>
        <span className="sxLogo"><img src={m.logo} alt="" width={28} height={28} /></span>
        <div>
          <a href={modelHref(m.key)}><strong>{m.label}</strong></a>
          <small>{m.maker}</small>
        </div>
        <em>10s from {m.prices[0][1]}</em>
      </header>
      <a
        href={make(m.key)}
        className="sxModelClip"
        aria-label={m.sample ? "Watch the " + m.label + " sample" : "Make a movie with " + m.label}
        onClick={(e) => {
          if (!m.sample) return;
          e.preventDefault();
          open(m);
        }}
      >
        {m.fresh && <i className="sxNew">New</i>}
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
            <img src={m.logo} alt="" width={64} height={64} />
            <b>{m.label}</b>
          </div>
        )}
      </a>
      <p>{m.best}</p>
      <a className="sxMake" href={make(m.key)}>Make it yours</a>
    </article>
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
    <section className="sxRow sxModels mBrand" id="models">
      <div className="sxRowHead">
        <h2>Choose your model</h2>
        <span><a href="/models">{models.length} models</a></span>
      </div>
      <p className="sxModelsLede">
        Watch each model&apos;s sample, then make your own movie with it. Prices are for a 10-second movie with sound.
      </p>
      <div className="sxRail sxModelRail">
        {models.map((m) => <ModelCard key={m.key} m={m} open={setShown} />)}
      </div>
      <dialog ref={dialog} className="sxPlayer" onClose={() => setShown(null)}
        onClick={(e) => { if (e.target === e.currentTarget) setShown(null); }}>
        {shown?.sample && (
          <div className="sxPlayerBox" style={{ "--brand": shown.color } as React.CSSProperties}>
            <button type="button" className="sxPlayerX" aria-label="Close" onClick={() => setShown(null)}>×</button>
            <video key={shown.key} src={shown.sample.video} poster={shown.sample.thumb} controls autoPlay playsInline
              className={shown.sample.portrait ? "tall" : ""} />
            <div className="sxPlayerInfo">
              <div>
                <h3><img src={shown.logo} alt="" width={26} height={26} /> {shown.label}</h3>
                <p>{shown.maker} · {shown.best}</p>
                <ul>
                  {shown.prices.map(([q, p]) => <li key={q}><b>{p}</b> 10s at {q}</li>)}
                </ul>
              </div>
              <a className="sxMake" href={make(shown.key)}>Make it yours with {shown.label}</a>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
