import type { Metadata } from "next";
import { Page, Meta, H2, P, A, Callout } from "@/components/DocUI";

export const metadata: Metadata = {
  alternates:{canonical:"/docs/faq"},
  title: "Account and Generation Help | 7Stories",
  description: "Frequently asked questions about 7stories: accounts, credits, models, images, videos, and more.",
};

const FAQS: { q: string; a: string }[] = [
  { q: "Is 7stories free?", a: "New accounts start with 50 free credits. Use HappyWan Standard at 480p with Astra Direct for a five-second movie at 40 credits. Review your total before generating." },
  { q: "Do I need an account to generate?", a: "Yes. Sign in and verify your email to generate and save stories. This protects your work and tracks your credits." },
  { q: "Can I use my own photos?", a: "Yes — upload up to 50 reference photos in the studio. They're used as a visual reference, and the first photo becomes the start frame for video." },
  { q: "Which image or video model should I pick?", a: "Start with HappyWan Standard at 480p. HD and Full HD cost more. The studio shows the total for your settings." },
  { q: "Can I choose the script language?", a: "Yes. The studio starts in English. Use the language selector to change it." },
  { q: "Why did my generation fail?", a: "Check your balance and file formats. If a provider is unavailable, try again later." },
  { q: "Can I edit the result after generating?", a: "Yes. After generation, use Edit story to change text, Regenerate for a new variation, or Redesign to apply a different style or engine." },
  { q: "How many stories can I save?", a: "As many as you like. Your saved stories live in your library in the dashboard." },
  { q: "What are credits and why do I need them?", a: "Credits map to the real cost of AI generation. Each image and film costs the underlying model API money, so credits keep usage fair and sustainable." },
];

export default function Faq() {
  return (
    <Page>
      <Meta
        kicker="Answers"
        title="Frequently asked questions"
        lede="Quick answers to the most common questions."
      />
      {FAQS.map((f, i) => (
        <div key={i} className="card p-5">
          <H2>{f.q}</H2>
          <P>{f.a}</P>
        </div>
      ))}
      <Callout type="info" title="Still stuck?">
        Browse the <A href="/docs">docs</A>, read the <A href="/tutorials">tutorials</A>, or
        open the studio and try the defaults.
      </Callout>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: FAQS.map((f) => ({
              "@type": "Question",
              name: f.q,
              acceptedAnswer: { "@type": "Answer", text: f.a },
            })),
          }),
        }}
      />
    </Page>
  );
}
