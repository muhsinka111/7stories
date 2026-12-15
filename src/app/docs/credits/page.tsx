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
  title: "Movie Pricing and Payment | 7Stories",
  description:
    "What each 7stories movie costs, how checkout works, and how to add funds to your balance.",
};

export default function Credits() {
  return (
    <Page>
      <Meta
        kicker="Billing"
        title="Pricing & payment"
        lede="Every movie is priced in US dollars by its length and quality. You see the total before you create it."
      />
      <H2>How pricing works</H2>
      <P>
        Change the length or resolution to see the total before generating.
        We reserve that amount, then return any unused part once the final
        writing and cover costs are known. If a render fails, the full amount
        returns to your balance.
      </P>
      <Table
        head={["Resolution", "Five seconds", "Ten seconds"]}
        rows={[
          ["480p", "$2.00", "$4.00"],
          ["720p", "$4.00", "$8.00"],
          ["1080p", "$8.00", "$16.00"],
        ]}
      />
      <P>
        These prices are for the Movie model. Pro renders faster and costs
        $2.72, $5.60 or $11.20 for five seconds at 480p, 720p or 1080p.
      </P>
      <H2>Paying for a movie</H2>
      <P>
        Pay for each movie at checkout, like any online order. If you have a
        balance, it is used first and you pay only the rest. You can also add
        funds to your balance at any time and use them on future movies.
      </P>
      <H2>Your starting balance</H2>
      <P>New accounts start with a $2.50 balance, enough for a five-second 480p movie. Choose Fit my balance to shorten a scene before you generate. An optional reference analysis costs up to $0.02 separately.</P>
      <H2>Extending a movie</H2>
      <P>
        Adding 15 seconds to a 45-second movie at 480p costs $6 for video plus
        writing. You pay for the new scenes only. The combined running time can
        reach ten minutes.
      </P>
      <P>
        <A href="/docs/models">Compare video prices</A> or{" "}
        <A href="/credits">add funds</A>.
      </P>
    </Page>
  );
}
