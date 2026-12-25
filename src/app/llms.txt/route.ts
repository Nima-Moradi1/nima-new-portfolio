import { buildLlmsTxt } from "@/lib/seo/llms";
import { textResponse } from "@/lib/seo/text-response";

// Generated from the English catalog at build time, so it can never drift
// from the pages it describes.
export const dynamic = "force-static";

export function GET() {
  return textResponse(buildLlmsTxt(), "text/plain");
}
