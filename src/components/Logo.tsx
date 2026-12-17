import "@fontsource/fredoka/latin-700.css";
import "./logo.css";

// The 7stories wordmark: puffy, glossy rainbow bubble letters that bob
// gently. Each letter is drawn three times: an extruded shadow behind,
// the coloured glyph, and a glossy highlight on top.
const LETTERS = ["7", "s", "t", "o", "r", "i", "e", "s"];

export default function Logo({
  size = 34,
  still = false,
  className = "",
}: {
  size?: number;
  still?: boolean;
  className?: string;
}) {
  return (
    <span
      className={"bub7" + (still ? " still" : "") + (className ? " " + className : "")}
      style={{ fontSize: size }}
      role="img"
      aria-label="7stories"
    >
      {LETTERS.map((c, i) => (
        <span key={i} data-c={c} className={"l" + i} aria-hidden="true">
          {c}
        </span>
      ))}
      <i className="b1" aria-hidden="true" />
      <i className="b2" aria-hidden="true" />
      <i className="b3" aria-hidden="true" />
    </span>
  );
}
