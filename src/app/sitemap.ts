import type { MetadataRoute } from "next";
import { findCaseStudy } from "@/content/project-evidence";
import { getLocalizedPath } from "@/i18n/paths";
import { routing } from "@/i18n/routing";
import { getPortfolio } from "@/lib/seo/catalog";
import {
  absoluteLanguageUrls,
  absoluteUrl,
  indexablePaths,
} from "@/lib/seo/urls";
import { CONTENT_UPDATED, site } from "@/lib/site";

/**
 * Every indexable page in every locale, with its language alternates, the
 * date of the last content change and the images it shows. The routes come
 * from the slug registry, so a new or removed project cannot leave the
 * sitemap out of step with the route folders.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date(CONTENT_UPDATED);
  const projects = getPortfolio(routing.defaultLocale).projects;

  return indexablePaths.flatMap(({ pathname, slug }) => {
    const project = slug ? findCaseStudy(projects, slug) : undefined;
    const images = project
      ? [
          project.image,
          ...(project.caseStudy.gallery ?? []).map((image) => image.src),
        ]
      : [site.portrait.path];

    return routing.locales.map((locale) => ({
      url: absoluteUrl(getLocalizedPath(locale, pathname)),
      lastModified,
      changeFrequency: "monthly" as const,
      priority: project ? (project.featured ? 0.9 : 0.8) : 1,
      alternates: { languages: absoluteLanguageUrls(pathname) },
      images: [...new Set(images)].map(absoluteUrl),
    }));
  });
}
