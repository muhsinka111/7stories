import Cinema from "@/components/Cinema";
import "./cinema.css";
export const metadata = {
  title: { absolute: "7stories — Make your own movie from photos" },
  description:
    "Turn your photos and your story into a personal AI movie. Watch Christmas, wedding, travel and pet samples and create your own.",
};
export const dynamic = "force-dynamic";
export default function Home() {
  return (
    <Cinema
      ready={
        !!(
          process.env.FAL_KEY &&
          process.env.OPENAI_API_KEY &&
          process.env.SUPABASE_URL &&
          process.env.SUPABASE_SERVICE_ROLE_KEY
        )
      }
    />
  );
}
