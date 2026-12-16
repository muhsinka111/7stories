import { SiteHeader, SiteFooter } from "@/components/SiteChrome";
import ProjectView from "@/components/ProjectView";
import "@/components/projects.css";

export const metadata = { title: "Film project | 7Stories", robots: { index: false, follow: false } };
export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <main className="sxPage pjPage">
      <SiteHeader />
      <section className="pjWrap"><ProjectView id={id} /></section>
      <SiteFooter />
    </main>
  );
}
