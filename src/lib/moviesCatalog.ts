import { base } from "./site";
import { collections, descriptions, filmPath } from "./catalog";
import { films, seconds } from "./films";
import { briefs } from "./briefs";

const examples = briefs
  .filter((b) => !films.some((f) => f[0] === b.id))
  .map((b) => [
    b.id,
    b.name,
    b.category === "brand" ? "Business" : "Family",
    b.prompt,
  ]);
const all = [...films, ...examples];
const ids = [
  ...new Set([...collections.flatMap((c) => c.ids), ...all.map((f) => f[0])]),
];
export const movies = ids.map((id) => {
  const [, title, genre, prompt] = all.find((f) => f[0] === id)!;
  const [description, date] = descriptions[id];
  const path = filmPath(id, title);
  const collection = collections.find((c) => c.ids.includes(id));
  const video = base + "/films/" + id + ".mp4",
    poster = base + "/films/" + id + ".webp";
  const name = title + " | " + genre + " Short Film";
  return {
    id,
    title,
    genre,
    prompt,
    path,
    collection,
    video,
    poster,
    name,
    description,
    date,
    seconds: seconds(id),
    url: base + path,
    create:
      "/dashboard?create=video&" +
      (examples.some((f) => f[0] === id) ? "brief" : "sample") +
      "=" +
      id,
  };
});
export type Movie = (typeof movies)[number];
export function itemList(items: Movie[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "7Stories short movies",
    numberOfItems: items.length,
    itemListElement: items.map((m, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: m.title,
      url: m.url,
    })),
  };
}
