import type { Metadata } from "next";
import { Page, Meta, H2, P, Ul, Li, Callout, A } from "@/components/DocUI";

export const metadata: Metadata = {
  alternates:{canonical:"/tutorials/best-ai-videos"},
  title: "How to make the best AI videos | 7Stories",
  description: "A guide to cinematic AI films in 7stories: start from an image, describe motion, pick the video engine, and choose the right resolution.",
};

export default function BestAiVideos() {
  return (
    <Page>
      <Meta
        kicker="Tutorial · Video"
        title="How to make the best AI videos"
        lede="The difference between a forgettable clip and a cinematic film comes down to five choices. Here they are."
      />
      <H2>1. Start from a strong image</H2>
      <P>
        The best AI videos are <em>image-to-video</em>. Upload a great reference photo or
        generate a cover image first, then use it as the opening frame. A clear, well-composed
        start frame gives the video direction.
      </P>
      <Callout type="tip" title="How in 7stories">
        Upload a photo you have permission to use. Put your most important reference first and describe the first movement.
      </Callout>
      <H2>2. Describe motion, not just the scene</H2>
      <P>
        Tell the video engine what moves and how. "The camera slowly pushes in… the flag
        waves… the couple turns toward the light." Motion words (pan, zoom, drift, fade, turn)
        matter more than adjectives.
      </P>
      <H2>3. Pick the video engine</H2>
      <Ul><Li>Movie is the standard model and Pro renders faster.</Li><Li>A five-second 480p scene costs $2.00 with Movie and $2.72 with Pro.</Li><Li>720p and 1080p cost more for the same length. Check the <A href="/credits">price calculator</A> before you render.</Li></Ul>
      <P>
        Want the <em>same person</em> across multiple scenes? That's the{" "}
        <A href="/tutorials/consistent-characters">consistent-characters workflow</A>.
      </P>
      <H2>4. Choose resolution</H2>
      <P>
        Try 480p for drafts, 720p for a social post or 1080p for a final presentation. Changing the resolution updates the price.
      </P>
      <H2>5. Regenerate until it moves right</H2>
      <P>
        Video is stochastic — the first take isn't always perfect. Use{" "}
        <strong>🎲 Regenerate</strong> to get fresh takes on the same prompt until one matches
        your vision.
      </P>
      <Callout type="info" title="Related">
        See <A href="/docs/models">AI models</A> for engine details, or the{" "}
        <A href="/tutorials/prompt-guide">prompt guide</A>.
      </Callout>
    </Page>
  );
}
