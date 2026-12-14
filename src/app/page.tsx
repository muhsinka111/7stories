import Cinema from "@/components/Cinema";
import "./cinema.css";
export const metadata = {
  title: { absolute: "7stories — Make your own movie from photos" },
  description:
    "Turn your photos and your story into a personal AI movie. Explore family films, product launches and company stories, then direct your own.",
};
export const dynamic = "force-dynamic";
export default function Home() {
  return <Cinema />;
}
