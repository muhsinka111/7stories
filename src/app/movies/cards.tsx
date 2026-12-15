import type { Movie } from "@/lib/moviesCatalog";
export default function Cards({ items }: { items: Movie[] }) {
  return (
    <div className="cards23">
      {items.map((m) => (
        <a href={m.path} key={m.id}>
          <figure>
            <img src={new URL(m.poster).pathname} loading="lazy" alt={m.description} />
            <span>▶　{m.seconds}s</span>
          </figure>
          <strong>{m.title}</strong>
          <small>{m.genre}</small>
        </a>
      ))}
    </div>
  );
}
