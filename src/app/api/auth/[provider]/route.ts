import { begin } from "@/lib/signin";
export async function GET(
  req: Request,
  { params }: { params: Promise<{ provider: string }> },
) {
  return begin(req, (await params).provider);
}
