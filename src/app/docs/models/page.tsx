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
        Choose Movie for standard rendering or Pro for faster rendering. The
        table compares the movie portion of a five-second render. Writing and
        optional cover art appear separately before you generate.
      </P>
      <Table
        head={["Resolution", "Movie", "Pro"]}
        rows={[
          ["480p", "$2.00", "$2.72"],
          ["720p", "$4.00", "$5.60"],
          ["1080p", "$8.00", "$11.20"],
        ]}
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
