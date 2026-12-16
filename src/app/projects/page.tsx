import { SiteHeader, SiteFooter } from "@/components/SiteChrome";
import ProjectsList from "@/components/ProjectsList";
import "@/components/projects.css";

export const metadata = { title: "My film projects | 7Stories", robots: { index: false, follow: false } };
export default function ProjectsPage() {
  return (
    <main className="sxPage pjPage">
      <SiteHeader />
      <header className="sxIntro">
        <small>Up to 60 minutes · 6 sessions</small>
        <h1>My film projects</h1>
        <p>Build a full film in sessions 1 to 6. Plan it from one idea, then make the whole film with one tap.</p>
      </header>
      <section className="pjWrap"><ProjectsList /></section>
      <SiteFooter />
    </main>
  );
}
