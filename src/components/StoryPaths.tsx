"use client";
import { descriptions } from "@/lib/catalog";
import { ArrowUpRight } from "lucide-react";
import { makeLike } from "@/lib/films";
import { CATEGORIES } from "@/lib/categories";
const paths = [
  ["family", "Family magic", "sleigh"],
  ["wedding", "Love stories", "vows"],
  ["books", "Fantasy", "flight"],
  ["pets", "Pet tales", "coast"],
  ["travel", "Travel diary", "dawn"],
  ["history", "History", "rome"],
  ["events", "Music & events", "rap"],
  ["product", "Product stories", "reveal"],
];
export default function StoryPaths() {
  return (
    <section className="paths7" aria-label="Start a new project">
      <div>
        <h2>What will you make?</h2>
      </div>
      <div className="pathsRail">
        {paths.map(([, title, id]) => (
          <a
            key={id}
            href={makeLike(id)}
          >
            <img src={"/films/" + id + ".webp"} alt={descriptions[id][0]} />
            <b>{title}</b>
            <ArrowUpRight />
          </a>
        ))}
      </div>
      <label>
        All categories
        <select
          aria-label="Start from a category"
          value=""
          onChange={(e) =>
            location.assign(
              "/dashboard?create=video&category=" +
                e.target.value,
            )
          }
        >
          <option value="" disabled>
            Choose a category
          </option>
          {CATEGORIES.map((c) => (
            <option key={c.key} value={c.key}>
              {c.label}
            </option>
          ))}
        </select>
      </label>
    </section>
  );
}
