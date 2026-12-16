import { SiteHeader, SiteFooter } from "@/components/SiteChrome";
export default function MovieLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="sxPage">
      <SiteHeader />
      {children}
      <SiteFooter />
    </main>
  );
}
