"use client";
import { useRef } from "react";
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
  const ref = useRef<HTMLElement>(null);
  function tilt(x: number, y: number) {
    const style = ref.current!.style;
    style.setProperty("--rx", x + "deg");
    style.setProperty("--ry", y + "deg");
  }
  return (
    <section
      id="legend"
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
        <span>✦　The 7Stories Gazette　✦</span>
        <span>No. 07</span>
      </div>
      <h2>Why 7Stories?</h2>
      <div className="columns7">
        <div>
          <p className="lead7">
            Legend has it that at the dawn of time, the universe divided its
            greatest secret into seven pieces.
          </p>
          <p>
            For thousands of years, humanity has been discovering its traces.
          </p>
          <ol>
            {seven.map((line) => (
              <li key={line}>
                <b>7</b> {line}
              </li>
            ))}
          </ol>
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
        <div>
          <p>
            From sacred scriptures to the legend of the Seven Sleepers, from
            ancient Egypt to the timeless love stories of China…
          </p>
          <p>
            Across civilizations, separated by centuries and oceans, the same
            number kept appearing.
          </p>
          <blockquote>What if it was never a coincidence?</blockquote>
          <p>
            Perhaps the universe has been telling us its secret through stories
            all along.
          </p>
        </div>
      </div>
      <div className="seal7">
        <b>7STORIES</b>
        <span>Behind every story lies a secret.</span>
      </div>
    </section>
  );
}
