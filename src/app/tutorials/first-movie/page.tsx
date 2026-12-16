import type { Metadata } from "next";
import { Page, Meta, H2, P, A, Ul, Li, Callout } from "@/components/DocUI";
import { showcaseMovies, type SiteMovie } from "@/lib/showcase";

export const revalidate = 300;
export const metadata: Metadata = {
  alternates: { canonical: "/tutorials/first-movie" },
  title: "How to Make Your First Movie with HappyWan | 7Stories",
  description:
    "A step-by-step guide to your first HappyWan movie: pick an idea, write a short story prompt, add photos, choose a length, generate, extend and share.",
};

const rel = (u: string) => new URL(u).pathname;
function Clip({ m, caption }: { m?: SiteMovie; caption: string }) {
  if (!m) return null;
  return (
    <figure className="my-5">
      <video
        controls
        playsInline
        preload="none"
        poster={rel(m.poster)}
        src={rel(m.video)}
        className="w-full rounded-2xl bg-black aspect-video object-cover"
      />
      <figcaption className="text-sm text-[--muted] mt-2">
        {caption} <a className="text-[--accent]" href={m.path}>Watch “{m.title}” →</a>
      </figcaption>
    </figure>
  );
}
const steps: { title: string; emoji: string; body: React.ReactNode; clip?: string; caption?: string }[] = [
  {
    title: "Pick one simple idea",
    emoji: "💡",
    body: (
      <P>
        Great first movies are small: one character, one place, one surprise. “A chipmunk refuses
        $100 million for his acorn” is a whole film. Write your idea in one sentence before you
        open the studio.
      </P>
    ),
    clip: "the-100m-acorn-short-1",
    caption: "One idea, one character, one twist.",
  },
  {
    title: "Write a short story prompt",
    emoji: "✍️",
    body: (
      <>
        <P>Describe what we see, in order, like a director talking to a camera crew:</P>
        <Ul>
          <Li><b>Who</b>: the main character and what they look like.</Li>
          <Li><b>Where</b>: the place, time of day and light.</Li>
          <Li><b>What happens</b>: the action, beat by beat, and how it ends.</Li>
          <Li><b>Sound</b>: spoken lines in quotes, music or ambience.</Li>
        </Ul>
        <P>
          Not sure what to write? Type your one-line idea and let the studio expand it into scenes.
          See the <A href="/tutorials/prompt-guide">prompt guide</A> for more examples.
        </P>
      </>
    ),
    clip: "change-the-channel-short-1",
    caption: "A clear premise: a remote that changes the channel on reality.",
  },
  {
    title: "Add your photos and references",
    emoji: "🖼️",
    body: (
      <P>
        HappyWan accepts up to 70 references in one scene, including up to 50 photos. Put your main
        character first, then add other people, pets, places or products. Clear, well-lit faces
        give the most recognizable results. References are optional: words alone work too.
      </P>
    ),
    clip: "45-seconds-70-references",
    caption: "45 seconds and dozens of references in a single pass.",
  },
  {
    title: "Choose the length and quality",
    emoji: "⏱️",
    body: (
      <P>
        Start with a short preview (5 to 15 seconds at 480p) to check the look, then make the
        final cut longer or sharper. HappyWan films a complete scene of up to 45 seconds in one take,
        and longer movies are joined from several scenes, up to 10 minutes. You see the price in
        minutes and dollars before you create.
      </P>
    ),
  },
  {
    title: "Generate with HappyWan",
    emoji: "🎬",
    body: (
      <P>
        Press create. Your movie renders in the background, usually in a few minutes, and appears in
        My studio. Choose HappyWan Pro if you want it rendered faster.
      </P>
    ),
    clip: "a-45-second-story-in-one-shot",
    caption: "A full story filmed in one shot.",
  },
  {
    title: "Edit and extend",
    emoji: "✂️",
    body: (
      <P>
        Like the result? Open it in My studio and choose Extend movie: describe what happens next and
        how much time to add. The new scene starts from your last frame, so the story continues.
        Not quite right? Adjust one detail of the prompt and try again rather than rewriting
        everything.
      </P>
    ),
    clip: "the-great-heist-short-2",
    caption: "Multi-scene stories are built one beat at a time.",
  },
  {
    title: "Download and share",
    emoji: "🍿",
    body: (
      <P>
        Download your movie in up to 1080p with sound, or publish it straight to your connected
        social accounts from My studio. Then start your next story.
      </P>
    ),
  },
];
export default async function FirstMovie() {
  const films = await showcaseMovies();
  const find = (slug?: string) => (slug ? films.find((f) => f.id === slug) : undefined);
  return (
    <Page>
      <Meta
        kicker="Start here"
        title="How to make your first movie 🍿🎥"
        lede="Seven steps from an idea to a finished HappyWan movie. Buy minutes, write your story, and let HappyWan film it."
      />
      <Callout title="One product, one model">
        One model, one studio: every 7Stories movie is made with HappyWan. You buy minutes of movie
        time and spend them on the scenes you create.
      </Callout>
      {steps.map((s, i) => (
        <section key={s.title} className="my-10">
          <H2>
            {s.emoji} Step {i + 1}: {s.title}
          </H2>
          {s.body}
          <Clip m={find(s.clip)} caption={s.caption ?? ""} />
        </section>
      ))}
      <H2>Ready?</H2>
      <P>
        <A href="/dashboard?create=video">Open the studio and make your first movie</A>, or{" "}
        <A href="/credits">see how many minutes you get</A>.
      </P>
    </Page>
  );
}
