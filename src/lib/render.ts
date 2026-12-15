import { quote, Selection } from "./rates";
export type RenderMovie = {
  id: string;
  title: string;
  scenes: { heading: string; body: string }[];
  remaining: number;
  previous?: string | null;
  held?: number;
  lengths?: number[];
  duration: number;
  resolution: string;
  model: string;
  aspect: string;
  cost: number | null;
};
export async function render(
  body: Selection,
  progress: (info: string) => void,
  update?: (movie: RenderMovie) => void,
) {
  let res = await fetch("/api/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, maxCents: quote(body).max }),
  });
  if (res.status === 202) {
    const { rid } = await res.json();
    progress("Rendering your movie. You can also check it in My studio.");
    return poll(rid, update);
  }
  return res;
}
export async function poll(rid: string, update?: (movie: RenderMovie) => void) {
  for (let i = 0; i < 2700; i++) {
    const res = await fetch("/api/generate?id=" + encodeURIComponent(rid), {
      cache: "no-store",
    });
    if (res.status !== 202) return res;
    if (update) {
      const data = await res.json();
      if (data.movie) update(data.movie);
    }
    await new Promise((r) => setTimeout(r, 8000));
  }
  throw Error("Still rendering. Check My studio for progress.");
}
