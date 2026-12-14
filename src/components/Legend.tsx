"use client";
import { useRef, useState } from "react";
const seven = [
  "Wonders of the World.",
  "Heavens above us.",
  "Continents beneath our feet.",
  "Seas beyond the horizon.",
  "Colors of the rainbow.",
  "Notes of music.",
  "Days of the week.",
];
export default function Legend({ paused }: { paused: boolean }) {
  const [open, unfold] = useState(false);
  const ref = useRef<HTMLElement>(null);
  function tilt(x: number, y: number) {
    const style = ref.current!.style;
    style.setProperty("--rx", x + "deg");
    style.setProperty("--ry", y + "deg");
  }
  return (
    <section
      id="legend"
      data-open={open}
      className={paused ? "still" : ""}
      ref={ref}
      onPointerMove={(e) => {
        if (paused || e.pointerType === "touch") return;
        const r = e.currentTarget.getBoundingClientRect();
        tilt(
          (0.5 - (e.clientY - r.top) / r.height) * 24,
          ((e.clientX - r.left) / r.width - 0.5) * 32,
        );
      }}
      onPointerLeave={() => tilt(0, 0)}
    >
      <div className="edition">
        <span>Vol. I</span>
        <span>✦　The 7Stories Archives　✦</span>
        <span>No. 07</span>
      </div>
      <h2>Our story</h2>
      <div className="columns7">
        <div>
          <p className="lead7">
            Legend has it that at the dawn of time, the universe divided its
            greatest secret into seven pieces.
          </p>
          <p>Seven wonders. Seven seas. Seven notes of music.</p>
          <blockquote>What if it was never a coincidence?</blockquote>
        </div>
        <div className="sky7" aria-hidden>
          <div className="dial7">
            <svg viewBox="-155 -155 310 310" fill="none" stroke="currentColor">
              {[149, 145, 135, 114, 111, 97].map((r) => (
                <circle key={r} r={r} strokeWidth={r === 145 ? 2 : 0.7} />
              ))}
              {Array.from({ length: 140 }, (_, i) => (
                <path
                  key={i}
                  transform={"rotate(" + (i * 360) / 140 + ")"}
                  d={"M0 -143V-" + (i % 5 ? 139 : 135)}
                />
              ))}
              {seven.map((_, i) => (
                <g key={i} transform={"rotate(" + (i * 360) / 7 + ")"}>
                  <path
                    d="M0 -134L2 -127L8 -124L2 -122L0 -115L-2 -122L-8 -124L-2 -127Z"
                    fill="currentColor"
                  />
                  <path
                    d="M0 -111L48 100L-87 -69L108 25L-108 25L87 -69L-48 100Z"
                    opacity=".22"
                    strokeWidth=".5"
                  />
                </g>
              ))}
            </svg>
            <i />
            <i />
            <i />
            <strong>7</strong>
          </div>
        </div>
      </div>
      <div className="fold7" id="legend-rest" aria-hidden={!open}>
        <div>
          <article>
            <p>
              From ancient Egypt to the love stories of China, from sacred texts
              to the Seven Sleepers, the same number kept appearing.
            </p>
            <p>
              Seven heavens above us. Seven continents beneath our feet. Seven
              colors in a rainbow. Seven days in a week.
            </p>
            <p>
              Perhaps the universe has been telling us its secret through
              stories all along.
            </p>
          </article>
        </div>
      </div>
      <button
        className="read7"
        aria-controls="legend-rest"
        aria-expanded={open}
        onClick={() => unfold(!open)}
      >
        {open ? "Roll up the scroll" : "Read the full legend"}{" "}
        <span aria-hidden>✦</span>
      </button>
      <div className="roller7" aria-hidden />
      <div className="seal7">
        <b>7STORIES</b>
        <span>Behind every story lies a secret.</span>
      </div>
    </section>
  );
}
