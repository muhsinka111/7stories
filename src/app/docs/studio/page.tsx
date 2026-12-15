import type { Metadata } from "next";
import { Page, Meta, H2, H3, P, Ul, Li, Callout, A, Table } from "@/components/DocUI";

export const metadata: Metadata = {
  alternates:{canonical:"/docs/studio"},
  title: "The studio | 7Stories",
  description: "Every option in the 7stories studio explained: categories, styles, formats, reference photos, output, image/video/language engines, tone, language, and size.",
};

export default function Studio() {
  return (
    <Page>
      <Meta
        kicker="Guide"
        title="The studio"
        lede="Direct a first scene, add references and check your budget before you render."/>
<H2>From idea to movie</H2>
<P>Pick an example from the <A href="/movies">short movie collection</A> or open the studio with a blank idea. Choose your format and category, then describe one action and what the camera should follow.</P>
<H2>Add references</H2>
<P>You can add up to 50 photos. Put your subject first. For visual direction, preview a public Google Photos video link or a local file. Astra can analyze four stills and suggest a prompt. You decide what to add to the scene.</P>
<H2>Choose a budget</H2>
<P>Compare HappyWan Standard and Prime at 480p, 720p or 1080p. The studio shows the maximum cost for your selected length, script and optional cover. Try the <A href="/credits">price calculator</A> before generating.</P>
<H2>After generation</H2>
      <Ul>
        <Li><strong>✏️ Edit story</strong> — change any heading or section text, then save.</Li>
        <Li><strong>🎲 Regenerate</strong> — a fresh variation with a new random seed.</Li>
        <Li><strong>🎨 Redesign</strong> — change the style or engine, then apply a new look.</Li>
        <Li><strong>⤴ Copy</strong> — copy the full story to the clipboard.</Li>
      </Ul>
      <H2>Enhance your prompt</H2>
      <P>
        Type a rough idea and click <em>✨ Enhance prompt</em>. 7stories expands it into a
        detailed, high-quality generation prompt using the category, style, and format you chose.
      </P>
      <Callout type="info" title="Related">
        See <A href="/docs/models">AI models</A> for engine details, or the{" "}
        <A href="/tutorials/prompt-guide">prompt guide</A> for better results.
      </Callout>
    </Page>
  );
}
