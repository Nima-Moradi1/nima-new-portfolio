import { projectSlugs, type ProjectSlug } from "@/content/project-evidence";
import { buildCaseStudyMarkdown } from "@/lib/seo/llms";
import { markdownMirrorFiles } from "@/lib/seo/urls";

// Markdown copy of each case study at /projects/<slug>.md, linked from
// /llms.txt. A path with a dot never reaches the locale router, so this does
// not shadow the HTML page at /projects/<slug>.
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
  return new Response(buildCaseStudyMarkdown(slug satisfies ProjectSlug), {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}
