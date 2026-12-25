import { buildLlmsFullTxt } from "@/lib/seo/llms";
import { textResponse } from "@/lib/seo/text-response";

export const dynamic = "force-static";

export function GET() {
  return textResponse(buildLlmsFullTxt(), "text/plain");
}
