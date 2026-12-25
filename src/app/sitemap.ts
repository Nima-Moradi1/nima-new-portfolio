import type { MetadataRoute } from "next";
import { portfolio } from "@/content/portfolio";
import {
  findCaseStudy,
  projectPath,
  projectSlugs,
} from "@/content/project-evidence";
import { getLanguagePaths, getLocalizedPath } from "@/i18n/paths";
import { routing } from "@/i18n/routing";
import { siteUrl } from "@/lib/site";

// Case-study routes come from the slug registry, so a new or removed project
// cannot leave the sitemap out of step with the route folders.
const routes = [
  { pathname: "/", priority: 1 },
  ...projectSlugs.map((slug) => ({
    pathname: projectPath(slug),
    priority: findCaseStudy(portfolio.projects, slug).featured ? 0.9 : 0.8,
  })),
];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();

  return routes.flatMap(({ pathname, priority }) => {
    const languagePaths = getLanguagePaths(pathname);
    const languages = Object.fromEntries(
      Object.entries(languagePaths).map(([locale, path]) => [
        locale,
        `${siteUrl}${path}`,
      ]),
    );

    return routing.locales.map((locale) => ({
      url: `${siteUrl}${getLocalizedPath(locale, pathname)}`,
      lastModified,
      changeFrequency: "monthly" as const,
      priority,
      alternates: { languages },
    }));
  });
}
