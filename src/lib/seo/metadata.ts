import type { Metadata, Viewport } from "next";
import {
  findCaseStudy,
  projectPath,
  type ProjectSlug,
} from "@/content/project-evidence";
import { getLanguagePaths, getLocalizedPath } from "@/i18n/paths";
import { routing, type AppLocale } from "@/i18n/routing";
import { evidenceMetadata } from "@/lib/evidence-metadata";
import { site, siteUrl } from "@/lib/site";
import {
  fillTemplate,
  getPortfolio,
  getSeoMessages,
  plainText,
} from "./catalog";
import { getSiteFacts } from "./facts";
import { homeUrl, shareImagePath } from "./urls";

/** Search results cut longer descriptions, so nothing longer is published. */
export const MAX_DESCRIPTION_LENGTH = 155;

export const SHARE_IMAGE_SIZE = { width: 1200, height: 630 } as const;
export const SHARE_IMAGE_TYPE = "image/png";

/** Plain-text description of at most 155 characters, cut at a word boundary. */
export function clipDescription(
  text: string,
  maxLength = MAX_DESCRIPTION_LENGTH,
): string {
  const plain = plainText(text).replace(/\s+/g, " ").trim();
  if (plain.length <= maxLength) return plain;
  const cut = plain.slice(0, maxLength - 1);
  const lastSpace = cut.lastIndexOf(" ");
  const words = lastSpace > 0 ? cut.slice(0, lastSpace) : cut;
  return `${words.replace(/[\s,;:،؛.]+$/u, "")}…`;
}

/** Generated 1200x630 share card of the home page or of one case study. */
export function shareImage(locale: AppLocale, slug?: ProjectSlug) {
  const { shareImage: alt } = getSeoMessages(locale);
  return {
    url: shareImagePath(locale, slug),
    ...SHARE_IMAGE_SIZE,
    type: SHARE_IMAGE_TYPE,
    alt: slug
      ? fillTemplate(alt.project, {
          title: findCaseStudy(getPortfolio(locale).projects, slug).title,
        })
      : alt.home,
  };
}

/** Canonical, hreflang (with x-default) and the résumé alternate of a page. */
export function pageAlternates(
  locale: AppLocale,
  pathname = "/",
): NonNullable<Metadata["alternates"]> {
  const { resume } = getSiteFacts(locale);
  return {
    canonical: getLocalizedPath(locale, pathname),
    languages: getLanguagePaths(pathname),
    types: {
      "application/pdf": [{ url: resume.path, title: resume.title }],
    },
  };
}

/** Open Graph fields every page shares. */
export function openGraphBase(locale: AppLocale) {
  return {
    siteName: getSiteFacts(locale).siteName,
    locale: site.ogLocales[locale],
    alternateLocale: routing.locales
      .filter((candidate) => candidate !== locale)
      .map((candidate) => site.ogLocales[candidate]),
  };
}

/**
 * Metadata of the locale layout. It doubles as the home page metadata,
 * because the home page adds nothing of its own; case studies and the 404
 * page override the page-specific fields.
 */
export function siteMetadata(locale: AppLocale): Metadata {
  const facts = getSiteFacts(locale);
  const image = shareImage(locale);
  const [firstName, ...familyNames] = facts.name.split(" ");

  return {
    metadataBase: new URL(siteUrl),
    title: { default: facts.title, template: `%s | ${facts.name}` },
    description: facts.description,
    applicationName: facts.siteName,
    authors: [{ name: facts.name, url: homeUrl(locale) }],
    creator: facts.name,
    publisher: facts.name,
    keywords: facts.keywords,
    alternates: pageAlternates(locale),
    openGraph: {
      type: "profile",
      firstName,
      lastName: familyNames.join(" "),
      url: getLocalizedPath(locale),
      title: facts.title,
      description: facts.description,
      images: [image],
      ...openGraphBase(locale),
    },
    twitter: {
      card: "summary_large_image",
      title: facts.title,
      description: facts.description,
      images: [image],
    },
    manifest: getLocalizedPath(locale, "/manifest.webmanifest"),
    // `src/app/favicon.ico` is added by its file convention.
    icons: {
      icon: [
        { url: "/favicon.svg", type: "image/svg+xml" },
        { url: "/icons/icon-192.png", type: "image/png", sizes: "192x192" },
      ],
      apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
    },
    formatDetection: { telephone: false, email: false, address: false },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
  };
}

/**
 * Metadata of a case study: the catalog facts from `evidenceMetadata`, with
 * the generated share card placed before the cover image.
 */
export function caseStudyMetadata(
  slug: ProjectSlug,
  locale: AppLocale,
): Metadata {
  const base = evidenceMetadata(slug, locale);
  const card = shareImage(locale, slug);
  const covers = [base.openGraph?.images ?? []].flat();

  return {
    ...base,
    openGraph: { ...base.openGraph, images: [card, ...covers] },
    twitter: { ...base.twitter, images: [card] },
  };
}

/** The 404 page: its own title, never indexed, no canonical of another page. */
export function notFoundMetadata(locale: AppLocale): Metadata {
  const { notFound } = getSeoMessages(locale);
  return {
    title: notFound.title,
    description: notFound.description,
    alternates: {},
    openGraph: null,
    twitter: null,
    robots: { index: false, follow: true },
  };
}

/**
 * Both `theme-color` entries carry the colour of the default theme, because a
 * first visit renders that theme in either OS colour scheme. The theme-colour
 * sync in `@/components/seo/theme-color-sync` follows the reader's choice.
 */
export const siteViewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  colorScheme: "dark light",
  themeColor: [
    {
      media: "(prefers-color-scheme: dark)",
      color: site.themeColors[site.defaultTheme],
    },
    {
      media: "(prefers-color-scheme: light)",
      color: site.themeColors[site.defaultTheme],
    },
  ],
};

export function caseStudyPathname(slug: ProjectSlug): string {
  return projectPath(slug);
}
