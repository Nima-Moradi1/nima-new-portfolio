import { buildLlmsTxt } from "@/lib/seo/llms";

// Generated from the English catalog at build time, so it can never drift
// from the pages it describes.
export const dynamic = "force-static";

export function GET() {
  return new Response(buildLlmsTxt(), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
