import {
  projectPath,
  projectSlugs,
  type ProjectSlug,
} from "@/content/project-evidence";
import { getLanguagePaths, getLocalizedPath } from "@/i18n/paths";
import { routing, type AppLocale } from "@/i18n/routing";
import { siteUrl } from "@/lib/site";

/** Absolute URL of a site path. The root keeps its trailing slash. */
export function absoluteUrl(path: string): string {
  return `${siteUrl}${path.startsWith("/") ? path : `/${path}`}`;
}

export function homeUrl(locale: AppLocale): string {
  return absoluteUrl(getLocalizedPath(locale));
}

export function caseStudyUrl(locale: AppLocale, slug: ProjectSlug): string {
  return absoluteUrl(getLocalizedPath(locale, projectPath(slug)));
}

/** hreflang map of a pathname, with absolute URLs. */
export function absoluteLanguageUrls(pathname = "/"): Record<string, string> {
  return Object.fromEntries(
    Object.entries(getLanguagePaths(pathname)).map(([language, path]) => [
      language,
      absoluteUrl(path),
    ]),
  );
}

/**
 * Path of a generated share card. The cards are set in Latin from the English
 * catalog, so every locale of a page shares one file; the `.png` suffix keeps
 * the path out of the locale router.
 */
export const HOME_SHARE_CARD = "home";

export function shareImagePath(slug?: ProjectSlug): string {
  return `/og/${slug ?? HOME_SHARE_CARD}.png`;
}

export const shareImageFiles = [HOME_SHARE_CARD, ...projectSlugs].map(
  (card) => `${card}.png`,
);

/** Markdown mirror of a case study, for assistants: `/projects/<slug>.md`. */
export function markdownMirrorPath(slug: ProjectSlug): string {
  return `${projectPath(slug)}.md`;
}

export const markdownMirrorFiles = projectSlugs.map((slug) => `${slug}.md`);

/** Every indexable page: the home page and the case studies. */
export const indexablePaths: ReadonlyArray<{
  pathname: string;
  slug?: ProjectSlug;
}> = [
  { pathname: "/" },
  ...projectSlugs.map((slug) => ({ pathname: projectPath(slug), slug })),
];

/**
 * Stable JSON-LD identifiers. Site-wide entities share one id in every
 * locale; page-bound nodes hang off the URL of their page.
 */
export const schemaIds = {
  person: `${siteUrl}/#person`,
  website: `${siteUrl}/#website`,
  resume: `${siteUrl}/#resume`,
  university: `${siteUrl}/#alumni-of`,
  organization: (experienceId: string) =>
    `${siteUrl}/#organization-${experienceId}`,
  profilePage: (locale: AppLocale) => `${homeUrl(locale)}#profile`,
  projectList: (locale: AppLocale) => `${homeUrl(locale)}#projects`,
  faq: (locale: AppLocale) => `${homeUrl(locale)}#faq`,
  webPage: (locale: AppLocale, slug: ProjectSlug) =>
    `${caseStudyUrl(locale, slug)}#webpage`,
  breadcrumb: (locale: AppLocale, slug: ProjectSlug) =>
    `${caseStudyUrl(locale, slug)}#breadcrumb`,
  work: (locale: AppLocale, slug: ProjectSlug) =>
    `${caseStudyUrl(locale, slug)}#work`,
} as const;

export const defaultLocale = routing.defaultLocale;
