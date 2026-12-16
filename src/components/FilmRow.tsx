import FilmCard from "./FilmCard";
import type { SiteMovie } from "@/lib/showcase";
// One horizontal, swipeable row of films (two cards per screen on phones).
export function FilmRow({ id, title, items, large = false }: { id: string; title: string; items: SiteMovie[]; large?: boolean }) {
  return (
    <section className="sxRow" id={"row-" + id}>
      <div className="sxRowHead">
        <h2>{title}</h2>
        <span>{items.length} {items.length === 1 ? "film" : "films"}</span>
      </div>
      <div className={"sxRail" + (large ? " sxRailLg" : "")}>
        {items.map((m) => (
          <FilmCard key={m.id} href={m.path} title={m.title} genre={m.genre} seconds={m.seconds}
            kind={m.kind} thumb={m.thumb} preview={m.preview} large={large} />
        ))}
      </div>
    </section>
  );
}
// A plain two-column (phone) grid of films.
export function FilmGrid({ items }: { items: SiteMovie[] }) {
  return (
    <div className="sxGrid">
      {items.map((m) => (
        <FilmCard key={m.id} href={m.path} title={m.title} genre={m.genre} seconds={m.seconds}
          kind={m.kind} thumb={m.thumb} preview={m.preview} />
      ))}
    </div>
  );
}
