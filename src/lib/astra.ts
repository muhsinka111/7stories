import { splitTime } from "./rates";
export type Shot = { heading: string; body: string };
export type Track = { name: string; url: string; seconds: number };
export function storyboard(brief: string, duration: number) {
  const parts = splitTime(duration);
  const beats = [
    "Establish the setting and introduce the lead",
    "Follow a small detail that catches the lead’s attention",
    "Show what the lead wants through a choice",
    "Move with the lead into a new part of the setting",
    "Introduce an obstacle in the foreground",
    "Show the first attempt and why it fails",
    "Pause for a close-up of the reaction",
    "Shift perspective to reveal a clue in the background",
    "Let the lead act on the clue",
    "Reveal an unexpected consequence",
    "Return to the earlier obstacle from a different angle",
    "Show the decisive action in a continuous shot",
    "Show the change that action caused",
    "Resolve the story with a visual echo of the opening",
  ];
  const lines = brief
    .trim()
    .split(/\n\s*\n/)
    .filter(Boolean);
  return parts.map((seconds, i) => {
    const heading =
      parts.length === 1
        ? "Single take"
        : beats[Math.round(((beats.length - 1) * i) / (parts.length - 1))];
    const start = Math.floor((i * lines.length) / parts.length),
      end = Math.floor(((i + 1) * lines.length) / parts.length);
    const content =
      lines.length < parts.length
        ? "Overall brief: " +
          brief +
          ". Show only the current beat, advancing without repeating earlier shots."
        : lines.slice(start, end).join("\n");
    return {
      heading,
      body:
        parts.length === 1
          ? brief
          : `Scene ${i + 1} of ${parts.length} · ${seconds}s. ${heading}. ${content}`,
    };
  });
}
