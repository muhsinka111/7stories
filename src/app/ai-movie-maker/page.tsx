import UseCasePage, { useCaseMetadata } from "@/components/UseCasePage";

export const revalidate = 300;
export const metadata = useCaseMetadata("/ai-movie-maker");
export default function Page() {
  return <UseCasePage path="/ai-movie-maker" />;
}
