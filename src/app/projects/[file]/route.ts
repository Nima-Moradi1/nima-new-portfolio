import { projectSlugs } from "@/content/project-evidence";
import { buildCaseStudyMarkdown } from "@/lib/seo/llms";
import { textResponse } from "@/lib/seo/text-response";
import { caseStudyUrl, markdownMirrorFiles } from "@/lib/seo/urls";

// Markdown copy of each case study at /projects/<slug>.md, linked from
// /llms.txt. The proxy matcher skips every path with a dot, so these files
// never reach the locale router and cannot shadow the HTML page at
// /projects/<slug> (which the proxy rewrites to /en/projects/<slug>).
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return markdownMirrorFiles.map((file) => ({ file }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ file: string }> },
) {
  const { file } = await params;
  const slug = projectSlugs.find((candidate) => `${candidate}.md` === file);
  if (!slug) return new Response("Not found", { status: 404 });
  return textResponse(
    buildCaseStudyMarkdown(slug),
    "text/markdown",
    caseStudyUrl("en", slug),
  );
}
