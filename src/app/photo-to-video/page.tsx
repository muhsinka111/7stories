import UseCasePage, { useCaseMetadata } from "@/components/UseCasePage";

export const revalidate = 300;
export const metadata = useCaseMetadata("/photo-to-video");
export default function Page() {
  return <UseCasePage path="/photo-to-video" />;
}
