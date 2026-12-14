import { splitTime } from "./rates";
export type Shot = { heading: string; body: string };
export type Track = { name: string; url: string; seconds: number };
export function storyboard(brief: string, duration: number) {
  const parts = splitTime(duration);
  const beats = [
    "Establish the setting and introduce the lead",
    "Set a goal",
    "Introduce a complication",
    "Explore the consequences",
    "Reveal a turning point",
    "Bring the conflict to a head",
    "Resolve the story",
  ];
  const lines = brief
    .trim()
    .split(/\n\s*\n/)
    .filter(Boolean);
  return parts.map((seconds, i) => {
    const heading =
      parts.length === 1
        ? "Single take"
        : beats[Math.round((6 * i) / (parts.length - 1))];
    const start = Math.floor((i * lines.length) / parts.length),
      end = Math.floor(((i + 1) * lines.length) / parts.length);
    const content = lines.slice(start, Math.max(start + 1, end)).join("\n");
    return {
      heading,
      body:
        parts.length === 1
          ? brief
          : `Scene ${i + 1} of ${parts.length} · ${seconds}s. ${heading}. ${content}`,
    };
  });
}
