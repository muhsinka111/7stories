import type { Metadata } from "next";
import { Page, Meta, H2, H3, P, Ul, Li, Ol, Callout, A, Step } from "@/components/DocUI";

export const metadata: Metadata = {
  alternates:{canonical:"/tutorials/best-ai-images"},
  title: "How to make the best AI images | 7Stories",
  description: "A practical guide to stunning AI images in 7stories: describe a moment, pick the right style and image model, and use reference photos.",
};

export default function BestAiImages() {
  return (
    <Page>
      <Meta
        kicker="Tutorial · Images"
        title="How to make the best AI images"
        lede="Most AI images fall flat because the description is vague. Here's how to get a cover image people actually pause on."
      />
      <H2>1. Describe the moment, not just the subject</H2>
      <P>
        Instead of "a wedding photo", write what's happening, the light, and the feeling:
      </P>
      <Ul>
        <Li><strong>Weak:</strong> "A wedding."</Li>
        <Li><strong>Strong:</strong> "A couple sharing a quiet smile at sunset on a rooftop overlooking Istanbul, warm golden light, soft bokeh, cinematic."</Li>
      </Ul>
      <Callout type="tip" title="Use Enhance">
        Type a rough idea and click <em>✨ Enhance prompt</em>. 7Stories writes the
        rich description for you.
      </Callout>
      <H2>2. Pick the right style</H2>
      <P>
        The visual style changes everything:
      </P>
      <Ul>
        <Li><strong>Photoreal</strong> — lifelike people and places.</Li>
        <Li><strong>Cinematic</strong> — film-like, dramatic, editorial.</Li>
        <Li><strong>Dreamy</strong> — soft, ethereal, ideal for newborn or memorial.</Li>
        <Li><strong>Vintage</strong> — timeless, nostalgic.</Li>
      </Ul>
      <H2>3. Plan your cover image</H2>
<P>For a GPT Image 1 cover, describe what belongs in the foreground and where you want space for a title. For a family movie, try a close portrait on the right and a soft beach horizon on the left.</P>
<H2>4. Add a reference photo</H2>
      <P>
        Upload a photo of the real person, place, or product. The model uses it as a
        visual reference, so the result matches reality far better.
      </P>
      <H2>5. Set the size, then generate</H2>
      <P>
        Pick an aspect ratio (16:9 is best for social and covers). Generate, then
        <strong> 🎲 Regenerate</strong> if you want more options or <strong>🎨 Redesign</strong> to
        try a different style or model.
      </P>
      <Callout type="info" title="Related">
        Level up further with the <A href="/tutorials/consistent-characters">consistent-characters</A>{" "}
        and <A href="/tutorials/prompt-guide">prompt guide</A>.
      </Callout>
    </Page>
  );
}
