import type { Metadata } from "next";
import { Page, Meta, H2, P, Ul, Li, Ol, Callout, A, Step } from "@/components/DocUI";

export const metadata: Metadata = {
  alternates:{canonical:"/tutorials/consistent-characters"},
  title: "Consistent characters across scenes | 7Stories",
  description: "Use photo references, repeat key details and extend a HappyWan movie to keep your main character recognizable across scenes.",
};

export default function ConsistentCharacters() {
  return (
    <Page>
      <Meta
        kicker="Tutorial · Pro"
        title="Consistent characters across scenes"
        lede="A clear reference photo and a few specific details can help the same character carry a story across shots."
/>
<H2>Start with one short scene</H2>
<Ol>
<Li>Upload a clear photo you have permission to use. Choose one with even lighting and an unobstructed face.</Li>
<Li>Describe two or three visible details you want to repeat, such as a yellow raincoat and round glasses.</Li>
<Li>Choose HappyWan Standard and try a five-second preview. Keep the action simple, like turning toward a sound.</Li>
<Li>Watch the last frame. If the character is easy to see, extend the movie from that frame. Repeat the clothing and setting in the next prompt.</Li>
</Ol>
<Callout type="tip" title="Check between scenes">Faces and clothing can still change. Review each short scene before spending credits on a longer sequence.</Callout>
<H2>Tips for consistency</H2>
      <Ul>
        <Li>Use one <strong>clear, high-resolution</strong> reference photo — not a group shot.</Li>
        <Li>Keep <strong>hair, clothing, and setting</strong> described the same way across scenes.</Li>
        <Li>For a multi-scene reel, generate one image per scene from the same reference, then animate each.</Li>
      </Ul>
      <Callout type="info" title="Related">
        New to prompts? Read the <A href="/tutorials/prompt-guide">prompt guide</A>. Picking an
        engine? See <A href="/docs/models">AI models</A>.
      </Callout>
    </Page>
  );
}
