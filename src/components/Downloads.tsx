import type { GeneratedStory } from "@/lib/story";

export function ScriptLink({
  title,
  sections,
  hook,
  cta,
}: Pick<GeneratedStory, "title" | "sections"> &
  Partial<Pick<GeneratedStory, "hook" | "cta">>) {
  const text = [
    title,
    hook,
    ...sections.map((s) => s.heading + "\n" + s.body),
    cta,
  ]
    .filter(Boolean)
    .join("\n\n");
  return (
    <a
      className="btn btn-ghost"
      href={"data:text/plain;charset=utf-8," + encodeURIComponent(text)}
      download={title + ".txt"}
    >
      Script ↓
    </a>
  );
}
export default function Downloads({ story }: { story: GeneratedStory }) {
  return (
    <div className="flex flex-wrap gap-2 my-3">
      <ScriptLink {...story} />
      {story.assets
        ?.filter((a) => a.url.startsWith("/api/movie?id="))
        .map((a) => (
          <a
            key={a.url}
            className="btn btn-primary"
            href={
              "/dashboard?tab=publish&movie=" +
              encodeURIComponent(a.url.split("=")[1])
            }
          >
            Share & post
          </a>
        ))}
      {story.assets?.map(({ url, kind }, i) =>
        url.startsWith("/api/movie?") ||
        /^data:image\/(jpeg|png|webp);base64,/.test(url) ? (
          <a
            key={i}
            className="btn btn-ghost"
            href={url}
            download={story.title + (kind === "image" ? ".jpg" : ".mp4")}
          >
            {kind === "image" ? "Cover" : "Movie"} ↓
          </a>
        ) : null,
      )}
    </div>
  );
}
