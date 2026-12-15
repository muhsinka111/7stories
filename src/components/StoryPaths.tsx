"use client";
import { descriptions } from "@/lib/catalog";
import { useState } from "react";
import { Clapperboard, PenLine, ArrowUpRight } from "lucide-react";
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
  const [movie, set] = useState(true);
  return (
    <section className="paths7" aria-label="Start a new project">
      <div>
        <h2>What will you make?</h2>
        <div>
          <button aria-pressed={movie} onClick={() => set(true)}>
            <Clapperboard />
            Make a movie
          </button>
          <button aria-pressed={!movie} onClick={() => set(false)}>
            <PenLine />
            Write a story
          </button>
        </div>
      </div>
      <div className="pathsRail">
        {paths.map(([category, title, id]) => (
          <a
            key={id}
            href={
              movie
                ? "/dashboard?create=video&sample=" + id
                : "/dashboard?create=text&category=" + category
            }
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
              "/dashboard?create=" +
                (movie ? "video" : "text") +
                "&category=" +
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
