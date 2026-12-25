import type { Metadata } from "next";
import en from "@/messages/en/portfolio.json";
import fa from "@/messages/fa/portfolio.json";
import de from "@/messages/de/portfolio.json";
import { findCaseStudy, type ProjectSlug } from "@/content/project-evidence";
import {
  localizedProjectPath,
  projectLanguages,
  projectOgLocales,
} from "@/lib/project-paths";
import type { AppLocale } from "@/i18n/routing";
import type { PortfolioContent } from "@/types/portfolio";

const catalogs: Record<AppLocale, PortfolioContent> = {
  en: en as PortfolioContent,
  fa: fa as PortfolioContent,
  de: de as PortfolioContent,
};

/** Page metadata of a case study. The cover image doubles as the share image. */
export function evidenceMetadata(
  slug: ProjectSlug,
  locale: AppLocale,
): Metadata {
  const project = findCaseStudy(catalogs[locale].projects, slug);
  const title = project.caseStudy.title;
  const canonical = localizedProjectPath(locale, slug);
  const images = [
    {
      url: project.image,
      width: project.imageWidth,
      height: project.imageHeight,
      alt: project.imageAlt,
    },
  ];
  return {
    title,
    description: project.summary,
    alternates: { canonical, languages: projectLanguages(slug) },
    openGraph: {
      type: "article",
      title,
      description: project.summary,
      url: canonical,
      locale: projectOgLocales[locale],
      images,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: project.summary,
      images,
    },
  };
}
