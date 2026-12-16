// Server-side originality check for prompts inspired by a YouTube video:
// finds any run of N or more consecutive words (normalised) that the output
// shares with the video's transcript, title or description.

export const OVERLAP_WORDS = 6;

export function normWords(s: string): string[] {
  return String(s ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u2018\u2019\u02bc'`]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .split(" ")
    .filter(Boolean);
}

function grams(words: string[], n: number) {
  const set = new Set<string>();
  for (let i = 0; i + n <= words.length; i++) set.add(words.slice(i, i + n).join(" "));
  return set;
}

export function sourceIndex(sources: string[], n = OVERLAP_WORDS) {
  return grams(sources.flatMap((s) => normWords(s)), n);
}

/** Word positions (in normWords(text)) covered by a copied run. */
export function overlapMask(text: string, index: Set<string>, n = OVERLAP_WORDS) {
  const w = normWords(text);
  const mask = new Array<boolean>(w.length).fill(false);
  for (let i = 0; i + n <= w.length; i++)
    if (index.has(w.slice(i, i + n).join(" "))) for (let k = i; k < i + n; k++) mask[k] = true;
  return { words: w, mask };
}

/** The copied passages in `text`, as readable phrases. */
export function findOverlaps(text: string, index: Set<string>, n = OVERLAP_WORDS) {
  const { words, mask } = overlapMask(text, index, n);
  const out: string[] = [];
  let start = -1;
  for (let i = 0; i <= words.length; i++) {
    if (i < words.length && mask[i]) {
      if (start < 0) start = i;
    } else if (start >= 0) {
      out.push(words.slice(start, i).join(" "));
      start = -1;
    }
  }
  return out;
}

const QUOTE = /(\u201c[^\u201d]*\u201d|"[^"]*"|\u2018[^\u2019]{3,}\u2019|(?<![\p{L}])'[^']{3,}'(?![\p{L}]))/gu;
const LINES = [
  "Wait, look over there, do you see that?",
  "I never thought today would turn out like this.",
  "Come on, we have to keep going.",
  "This is more beautiful than I imagined.",
  "Okay, now it is our turn.",
  "Did you hear that? Something is coming.",
];

/**
 * Last-resort clean-up when a regenerated prompt still copies the source:
 * quoted lines that copy the source become invented lines, and any other
 * copied passage is removed. Returns text with no N-word overlap.
 */
export function scrubOverlaps(text: string, index: Set<string>, n = OVERLAP_WORDS) {
  let out = text;
  // 1) replace quoted dialogue that overlaps
  let li = 0;
  out = out.replace(QUOTE, (q) => {
    if (!findOverlaps(q, index, n).length) return q;
    const open = q[0] === '"' ? '"' : q[0] === "\u2018" ? "\u2018" : q[0] === "'" ? "'" : "\u201c";
    const close = open === '"' ? '"' : open === "'" ? "'" : open === "\u2018" ? "\u2019" : "\u201d";
    let line = LINES[li++ % LINES.length];
    while (findOverlaps(line, index, n).length) line = "Let us see what happens next";
    return open + line + close;
  });
  // 2) drop any remaining copied words outside quotes
  for (let guard = 0; guard < 20 && findOverlaps(out, index, n).length; guard++) {
    const tokens = [...out.matchAll(/[\p{L}\p{N}][\p{L}\p{N}\u2019']*/gu)];
    // Map each token to its normalised word count so the mask lines up.
    const counts = tokens.map((t) => normWords(t[0]).length);
    const { mask } = overlapMask(out, index, n);
    const drop: [number, number][] = [];
    let wi = 0;
    for (let t = 0; t < tokens.length; t++) {
      const c = counts[t];
      const hit = c > 0 && mask.slice(wi, wi + c).some(Boolean);
      wi += c;
      if (hit) drop.push([tokens[t].index!, tokens[t].index! + tokens[t][0].length]);
    }
    for (const [a, b] of drop.reverse()) out = out.slice(0, a) + out.slice(b);
    out = out.replace(/\(\s*\)|\u201c\s*\u201d|"\s*"/g, "").replace(/[ \t]{2,}/g, " ").replace(/\s+([,.;:!?])/g, "$1").replace(/([,;:])(\s*[,;:.])+/g, "$2");
  }
  return out.trim();
}
