import type { Metadata } from "next";
import {
  Page,
  Meta,
  H2,
  P,
  Ul,
  Li,
  Callout,
  A,
  Table,
} from "@/components/DocUI";
import { videoModels, qualities, usd, cents } from "@/lib/rates";

export const metadata: Metadata = {
  alternates:{canonical:"/docs/models"},
  title: "AI models | 7Stories",
  description:
    "Choose the right AI image, video, and language model in 7stories. What each engine does and what it costs.",
};

export default function Models() {
  return (
    <Page>
      <Meta
        kicker="Reference"
        title="AI models"
        lede="7stories lets you pick the engine for each job — image, video, and writing. Here’s how to choose."
      />
      <H2>Video engines</H2>
      <P>
        Astra picks a model for your brief: one you name, such as Kling, or
        one suited to the scene, like PixVerse for cartoons, Seedance for
        dialogue, Kling for action and for realistic 3D looks inside the body.
        Choose another in the review at any time. Movie and Pro make films up
        to ten minutes and use your photos, audio and starting frames. The
        other models make films up to two minutes from your words, joined from
        shots of the length shown. The table compares the movie portion of a
        five-second render.
      </P>
      <Table
        head={["Model", "Longest movie", "Longest shot", ...qualities]}
        rows={Object.values(videoModels).map((m) => [
          m.label,
          m.max / 60 + " minutes",
          (m.clip ?? 45) + " seconds",
          ...m.rates.map((r) => (r == null ? "Not offered" : usd(cents(r * 5)))),
        ])}
      />
      <H2>From a shot to a film</H2>
      <P>
        Choose 2 seconds to 10 minutes. For longer films, the writer plans
        scenes of up to 45 seconds. Each new scene starts from the preceding
        shot’s final frame. Appearance and voices can vary between scenes.
      </P>
      <P>
        Open a completed movie in My studio and choose Extend movie. Describe
        the next action and choose how much time to add. The original stays in
        your studio.
      </P>
      <H2>Writing and cover art</H2>
      <P>
        Choose GPT-4o mini for economical scripts or GPT-4.1 for more detailed
        direction. Optional cover art uses GPT Image 1 at medium quality.
      </P>
      <A href="/dashboard?create=video">Make a movie</A>
    </Page>
  );
}
