import { buildLlmsFullTxt } from "@/lib/seo/llms";
import { textResponse } from "@/lib/seo/text-response";
import { homeUrl } from "@/lib/seo/urls";

export const dynamic = "force-static";

export function GET() {
  // The file repeats the English pages; the home page is their entry point.
  return textResponse(buildLlmsFullTxt(), "text/plain", homeUrl("en"));
}
