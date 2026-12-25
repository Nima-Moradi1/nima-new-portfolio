import type { Metadata } from "next";
import {
  findCaseStudy,
  projectPath,
  type ProjectSlug,
} from "@/content/project-evidence";
import { getLocalizedPath } from "@/i18n/paths";
import type { AppLocale } from "@/i18n/routing";
import { CONTENT_UPDATED } from "@/lib/site";
import { getPortfolio } from "@/lib/seo/catalog";
import {
  clipDescription,
  openGraphBase,
  pageAlternates,
} from "@/lib/seo/metadata";
import { homeUrl } from "@/lib/seo/urls";

/**
 * What the catalog states about a case study, as page metadata: its title,
 * its summary (cut to the description limit) and its cover as a share image.
 * `caseStudyMetadata` in `@/lib/seo/metadata` adds the generated share card.
 */
export function evidenceMetadata(
  slug: ProjectSlug,
  locale: AppLocale,
): Metadata {
  const project = findCaseStudy(getPortfolio(locale).projects, slug);
  const title = project.caseStudy.title;
  const description = clipDescription(project.summary);
  const pathname = projectPath(slug);
  const cover = {
    url: project.image,
    width: project.imageWidth,
    height: project.imageHeight,
    alt: project.imageAlt,
  };

  return {
    title,
    description,
    keywords: project.technologies,
    alternates: pageAlternates(locale, pathname),
    openGraph: {
      type: "article",
      title,
      description,
      url: getLocalizedPath(locale, pathname),
      authors: [homeUrl(locale)],
      modifiedTime: CONTENT_UPDATED,
      images: [cover],
      ...openGraphBase(locale),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [cover],
    },
  };
}
