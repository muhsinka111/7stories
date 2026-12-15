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
  alternates:{canonical:"/docs/credits"},
  title: "How Movie Credits and Extensions Work | 7Stories",
  description:
    "How credits work in 7stories, what each generation costs, and how to buy credit packs or plans.",
};

export default function Credits() {
  return (
    <Page>
      <Meta
        kicker="Billing"
        title="Credits & pricing"
        lede="Every generation uses credits. Here’s how they work and what things cost."
      />
      <H2>One credit is $0.05</H2>
      <P>
        Change the length, resolution or model to see your maximum total before
        generating. We reserve that amount, then return unused credits when the
        actual writing and cover costs are known. Failed renders release the
        reservation.
      </P>
      <H2>Your first 50 credits</H2>
      <P>With HappyWan Standard at 480p and Astra Direct, five seconds costs 40 credits and six seconds costs 48. Matching a ten-second sample costs 80. Choose Fit my balance to shorten a scene before you generate. An optional reference analysis uses up to 0.4 credits separately.</P>
      <H2>Extending a movie</H2>
      <P>
        Adding 15 seconds to a 45-second movie with HappyWan at 480p costs $6
        for video plus writing. You pay for the new scenes only. The combined
        running time can reach ten minutes.
      </P>
      <P>
        <A href="/docs/models">Compare video prices</A> or{" "}
        <A href="/credits">request credits</A>.
      </P>
    </Page>
  );
}
