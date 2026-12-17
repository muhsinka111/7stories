"use client";
import { sampleVideo, samplePoster } from "@/lib/studioSamples";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Film,
  Play,
  SlidersHorizontal,
  Sparkles,
  X,
  Check,
  Clock3,
  Scan,
  Camera,
  AudioLines,
} from "lucide-react";
import { quote, usd, balanceCents, type Selection } from "@/lib/rates";
import { briefs } from "@/lib/briefs";
import { movies } from "@/lib/moviesCatalog";
import Quote from "./Quote";
import "@fontsource/fraunces/latin-700.css";
import "@fontsource/fraunces/latin-600-italic.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "./studio.css";

export function Sheet({
  open,
  title,
  children,
  close,
  action,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  close?: () => void;
  action?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (open) {
      d.showModal();
      d.scrollTop = 0;
    } else d.close();
    return () => d.close();
  }, [open]);
  return (
    <dialog
      className="sheet28"
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close?.();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close?.();
      }}
    >
      <div>
        <div className="top28">
          <h2>{title}</h2>
          {close && (
            <button type="button" aria-label="Close" onClick={close}>
              <X />
            </button>
          )}
        </div>
        <div className="inside28">{children}</div>
        {action && <div className="action28">{action}</div>}
      </div>
    </dialog>
  );
}
export function Process({
  label,
  children,
  stage = 0,
  live = false,
}: {
  label: string;
  children?: ReactNode;
  stage?: number;
  live?: boolean;
}) {
  const [mini, minimize] = useState(false);
  return (
    <>
      {mini && (
        <div className="mini28">
          <button className="gold28" onClick={() => minimize(false)}>
            View render progress
          </button>
          <a href="/dashboard?tab=downloads">My movies →</a>
        </div>
      )}
      <Sheet
        open={!mini}
        close={live ? () => minimize(true) : undefined}
        title={label}
      >
        <div className="pipeline28" aria-label="Production tools">
          {[Sparkles, Scan, Camera, AudioLines, Film].map((Icon, i) => (
            <div key={i} data-lit={i <= stage}>
              <span>
                <Icon />
              </span>
              {["Astra", "Inputs", "Shots", "Sound", "Film"][i]}
            </div>
          ))}
        </div>
        {children || (
          <div role="status" className="pulse28">
            {label}
          </div>
        )}
      </Sheet>
    </>
  );
}
export function detectTime(s: string) {
  const m = Array.from(
    s.matchAll(/\b(\d{1,3})\s*(seconds?|secs?|s|minutes?|mins?|m)\b/gi),
  ).at(-1);
  if (m) {
    const n = +m[1] * (m[2].toLowerCase().startsWith("m") ? 60 : 1);
    if (n >= 2 && n <= 600) return n;
  }
}
export function Slate({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="slate28">
      <div>
        <small>7STORIES &nbsp; / &nbsp; DIRECTOR’S ROOM</small>
        <h1>
          {title}
          <i>.</i>
        </h1>
      </div>
      {children}
    </div>
  );
}
export function Showcase({
  sample,
  onPick,
  src,
  label,
  remix = false,
}: {
  sample?: string;
  onPick: (id: string) => void;
  src?: string;
  label?: string;
  remix?: boolean;
}) {
  const [watch, set] = useState(""),
    rail = useRef<HTMLDivElement>(null);
  const options = remix
    ? movies.map((m) => ({ id: m.id, name: m.title }))
    : [
        "wonder",
        "5",
        "vows",
        "rome",
        "0",
        "reveal",
        "mic",
        "coast",
        "venture",
        "memory",
        "spring",
      ].map((id) => briefs.find((b) => b.id === id)!);
  const id = watch === "source" ? sample || "" : watch;
  const name =
    (watch === "source" && label) ||
    options.find((b) => b.id === id)?.name ||
    movies.find((m) => m.id === id)?.title ||
    "Movie preview";
  const url = (watch === "source" && src) || sampleVideo(id);
  return (
    <div className="show28">
      {src && (
        <button className="source28" onClick={() => set("source")}>
          {sample ? (
            <img src={samplePoster(sample)} alt="" />
          ) : (
            <Play />
          )}
          <span>
            Reference · {label || movies.find((m) => m.id === sample)?.title}
          </span>
          <Play />
        </button>
      )}
      <div className="row28">
        <h2>
          Get inspired <small>OPTIONAL</small>
        </h2>
        <button
          type="button"
          aria-label="Previous templates"
          onClick={() =>
            rail.current?.scrollBy({ left: -300, behavior: "smooth" })
          }
        >
          <ChevronLeft />
        </button>
        <button
          type="button"
          aria-label="Next templates"
          onClick={() =>
            rail.current?.scrollBy({ left: 300, behavior: "smooth" })
          }
        >
          <ChevronRight />
        </button>
      </div>
      <div className="reel28" ref={rail}>
        {options.map((b) => (
          <button
            type="button"
            key={b.id}
            aria-pressed={sample === b.id}
            aria-label={"Preview " + b.name}
            onClick={() => set(b.id)}
          >
            <img src={samplePoster(b.id)} loading="lazy" alt="" />
            {sample === b.id ? <Check /> : <Play fill="white" />}
            <span>
              {remix
                ? b.name
                : b.name
                    .replace("Family adventure", "Adventure")
                    .replace("Company introduction", "Business")
                    .replace("Fashion campaign", "Fashion")
                    .replace("Family history", "Memories")}
            </span>
          </button>
        ))}
      </div>
      <Sheet
        open={!!watch}
        title={name}
        close={() => set("")}
        action={
          watch !== "source" && (
            <button
              type="button"
              className="gold28"
              onClick={() => {
                set("");
                onPick(id);
              }}
            >
              {remix ? "Remix this movie" : "Use this template"} <ArrowRight />
            </button>
          )
        }
      >
        {watch && (
          <video
            controls
            autoPlay
            playsInline
            src={url}
            style={{ maxHeight: "57dvh", width: "100%" }}
          />
        )}
      </Sheet>
    </div>
  );
}
export function Order({
  settings,
  change,
  balance,
  onConfirm,
  disabled,
  children,
  directOnly = false,
  review,
  close,
  open,
  reason,
  onPay,
  paying = false,
  astra,
}: {
  astra?: string;
  settings: Selection;
  change: (s: Selection) => void;
  balance?: number | null;
  onConfirm: () => void;
  disabled: boolean;
  children?: ReactNode;
  directOnly?: boolean;
  review: boolean;
  close: () => void;
  open: () => void;
  reason?: string;
  onPay?: () => void;
  paying?: boolean;
}) {
  const money = quote(settings),
    film = money.motion > 0,
    short = balance != null && balanceCents(balance) < money.max,
    // Stripe's smallest charge is $0.50; balances move in 5-cent steps.
    due = Math.max(
      50,
      Math.ceil((money.max - balanceCents(balance ?? 0)) / 5) * 5,
    ),
    pay = short && Boolean(onPay) && settings.assetMode === "video";
  const label = film
    ? "Generate movie"
    : settings.assetMode === "text"
      ? "Write story"
      : "Create cover";
  const price = (money.cover || money.script ? "Up to " : "") + usd(money.max);
  return (
    <>
      <div className="pick28">
        {film && (
          <>
            <button type="button" onClick={open}>
              <Clock3 />
              {settings.duration}s
            </button>
            <button type="button" onClick={open}>
              {settings.resolution}
            </button>
          </>
        )}
        <button type="button" onClick={open}>
          <SlidersHorizontal />
          {film ? "Options" : "Writing options"}
        </button>
      </div>
      <div className="dock28">
        <div>
          <button type="button" onClick={open}>
            <b>{price}</b>
            <small>
              {money.deal ? (
                <>
                  {money.deal} · <s>{usd(money.full)}</s>
                </>
              ) : film ? (
                "This video"
              ) : (
                "This story"
              )}{" "}
              ·{" "}
              {pay
                ? "Pay at checkout"
                : short
                  ? "Low balance"
                  : "Review options"}
            </small>
          </button>
          <button
            type="button"
            className="gold28"
            onClick={open}
            disabled={disabled}
          >
            {label}
            <ArrowRight />
          </button>
        </div>
      </div>
      <Sheet
        open={review}
        title={film ? "Review your movie" : "Review your story"}
        close={close}
        action={
          <>
            {short &&
              settings.assetMode === "video" &&
              balance != null &&
              balanceCents(balance) >=
                quote({
                  ...settings,
                  model: "direct",
                  duration: 5,
                  resolution: "480p",
                  videoModel: "happywan",
                }).max && (
                <button
                  className="quick28"
                  type="button"
                  onClick={() =>
                    change({
                      ...settings,
                      model: "direct",
                      duration: 5,
                      resolution: "480p",
                      videoModel: "happywan",
                      assetMode: "video",
                    })
                  }
                >
                  Switch to 5s · 480p ·{" "}
                  {usd(
                    quote({
                      ...settings,
                      model: "direct",
                      duration: 5,
                      resolution: "480p",
                      videoModel: "happywan",
                    }).max,
                  )}
                </button>
              )}
            {pay ? (
              <div className="row28">
                <span>
                  {balanceCents(balance ?? 0) > 0
                    ? "Your balance covers " +
                      usd(balanceCents(balance ?? 0)) +
                      ". Pay the other " +
                      usd(due) +
                      " at checkout."
                    : "Pay " + usd(due) + " at checkout. No top-up needed."}
                </span>
                <a
                  href="/dashboard?tab=billing"
                  target="_blank"
                  rel="noreferrer"
                >
                  Or add funds ↗
                </a>
              </div>
            ) : short ? (
              <div className="row28">
                <span>Add {usd(due)} to make this video</span>
                <a
                  href="/dashboard?tab=billing"
                  target="_blank"
                  rel="noreferrer"
                >
                  Add funds ↗
                </a>
              </div>
            ) : null}
            <button
              type="button"
              className="gold28"
              disabled={
                disabled ||
                paying ||
                (!reason && ((short && !pay) || balance == null))
              }
              onClick={reason ? close : pay ? onPay : onConfirm}
            >
              {reason ||
                (paying
                  ? "Opening checkout…"
                  : pay
                    ? "Pay " + usd(due) + " & make my movie"
                    : label + " · " + price)}
              <ArrowRight />
            </button>
          </>
        }
      >
        {children}
        <Quote
          settings={settings}
          change={change}
          balance={balance}
          disabled={disabled}
          directOnly={directOnly}
          astra={astra}
        />
      </Sheet>
    </>
  );
}
