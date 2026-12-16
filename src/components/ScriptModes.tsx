"use client";
import { useEffect, useState } from "react";
import ScriptGenerator from "./ScriptGenerator";
import FilmPlanner from "./FilmPlanner";

export default function ScriptModes() {
  const [film, setFilm] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(location.search).get("mode") === "film") setFilm(true);
  }, []);
  const pick = (f: boolean) => {
    setFilm(f);
    const u = new URL(location.href);
    if (f) u.searchParams.set("mode", "film");
    else u.searchParams.delete("mode");
    history.replaceState(null, "", u);
  };
  return (
    <>
      <div className="fpTabs" role="tablist">
        <button role="tab" type="button" aria-selected={!film} onClick={() => pick(false)}>One movie<small>up to 10 min</small></button>
        <button role="tab" type="button" aria-selected={film} onClick={() => pick(true)}>Whole film<small>up to 60 min · 6 sessions</small></button>
      </div>
      {film ? <FilmPlanner /> : <ScriptGenerator />}
    </>
  );
}
