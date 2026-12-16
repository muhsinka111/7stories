// A clean, human title for a movie: the film's title, or the first real line of the
// idea, never the STYLE / SHOT / SCENE scaffolding that prompts can start with.
const LABEL =
  /^(?:style|look|visual style|mood|shot(?:\s*\d+)?|scene(?:\s*\d+)?|camera|sound|audio|lighting|dialogue|format|aspect(?: ratio)?|duration|length|characters?|setting|tone|genre|language|music|voice(?:over)?|notes?|session(?:\s*\d+)?|prompt|title|idea|logline)\b(?:\s*\([^)]*\))?\s*[:\-–—]\s*/i;
const BARE_LABEL =
  /^(?:style|look|shot(?:\s*\d+)?|scene(?:\s*\d+)?|camera|sound|audio|session|prompt)\b(?:\s*\([^)]*\))?\s*[:\-–—]?\s*$/i;
const SCAFFOLD_ONLY =
  /^(?:overall brief|single take|keep the same subject.*|no on-screen text.*|dialogue language:.*)$/i;

export function cleanMovieTitle(
  ...candidates: (string | null | undefined)[]
): string {
  for (const raw of candidates) {
    if (typeof raw !== "string") continue;
    for (let line of raw.split(/\n+/)) {
      line = line.replace(/^[#>*\-\s]+/, "").trim();
      if (!line || BARE_LABEL.test(line) || SCAFFOLD_ONLY.test(line)) continue;
      // Drop leading scaffolding labels, e.g. "STYLE (apply to every shot):".
      let prev = "";
      let styled = false;
      while (prev !== line && LABEL.test(line)) {
        prev = line;
        if (/^(?:style|look|visual style|mood)\b/i.test(line)) styled = true;
        line = line.replace(LABEL, "").trim();
      }
      // "STYLE (...): cinematic neon" only names a look; the idea is on a later line.
      if (styled && line.length < 40 && !/[.!?]/.test(line.slice(0, -1))) continue;
      if (!line || BARE_LABEL.test(line)) continue;
      if (/^(?:scene|shot)\s*\d+/i.test(line) && line.length < 40) continue;
      const first = line.split(/(?<=[.!?])\s+/)[0].replace(/[\s:;,\-–—]+$/, "");
      if (first.length < 2) continue;
      return first.length > 80 ? first.slice(0, 77).trimEnd() + "…" : first;
    }
  }
  return "Untitled movie";
}
