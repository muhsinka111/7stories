import { complete } from "@/lib/signin";
export async function GET(
  req: Request,
  { params }: { params: Promise<{ provider: string }> },
) {
  return complete(req, (await params).provider);
}
export const POST = GET;
