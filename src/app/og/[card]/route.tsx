import { projectSlugs } from "@/content/project-evidence";
import { caseStudyShareImage, homeShareImage } from "@/lib/seo/share-image";
import { HOME_SHARE_CARD, shareImageFiles } from "@/lib/seo/urls";

// Share cards at /og/home.png and /og/<slug>.png, rendered once at build
// time. One file serves every locale of a page; see `@/lib/seo/share-image`.
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return shareImageFiles.map((card) => ({ card }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ card: string }> },
) {
  const { card } = await params;
  if (card === `${HOME_SHARE_CARD}.png`) return homeShareImage();
  const slug = projectSlugs.find((candidate) => `${candidate}.png` === card);
  return slug
    ? caseStudyShareImage(slug)
    : new Response("Not found", { status: 404 });
}
