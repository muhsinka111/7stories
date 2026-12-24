// Shared blocks for the search landing pages (/models, /models/<slug>, use cases).
import { linkNames } from "@/lib/seoPages";

export function JsonLd({ data }: { data: object }) {
  return (
    <script type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
  );
}

export const faqLd = (faq: [string, string][]) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faq.map(([q, a]) => ({
    "@type": "Question",
    name: q,
    acceptedAnswer: { "@type": "Answer", text: a },
  })),
});

export const crumbsLd = (base: string, items: [string, string][]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map(([name, path], i) => ({
    "@type": "ListItem",
    position: i + 1,
    name,
    item: base + path,
  })),
});

export function Faq({ items }: { items: [string, string][] }) {
  return (
    <section className="sxFaq">
      <h2>Questions</h2>
      {items.map(([q, a]) => (
        <details key={q}>
          <summary>{q}</summary>
          <p>{a}</p>
        </details>
      ))}
    </section>
  );
}

export function Band({ title, text, href = "/dashboard?create=video", label = "Make a movie" }: {
  title: string; text: string; href?: string; label?: string;
}) {
  return (
    <section className="sxBand">
      <div>
        <h2>{title}</h2>
        <p>{text}</p>
      </div>
      <div className="sxActions">
        <a className="sxBtn" href={href}>{label}</a>
        <a className="sxGhost" href="/credits">See prices</a>
      </div>
    </section>
  );
}

export function Related({ paths }: { paths: string[] }) {
  return (
    <section className="sxRelated">
      <h2>Keep exploring</h2>
      <ul>
        {paths.map((p) => (
          <li key={p}><a href={p}>{linkNames[p] ?? p} →</a></li>
        ))}
      </ul>
    </section>
  );
}
