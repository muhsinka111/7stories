import UseCasePage, { useCaseMetadata } from "@/components/UseCasePage";

export const revalidate = 300;
export const metadata = useCaseMetadata("/story-to-video");
export default function Page() {
  return <UseCasePage path="/story-to-video" />;
}
