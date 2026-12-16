import { SiteHeader, SiteFooter } from "@/components/HappyWanHome";
import "@/components/happywan.css";
export default function MovieLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="hwPage">
      <SiteHeader />
      {children}
      <SiteFooter />
    </main>
  );
}
