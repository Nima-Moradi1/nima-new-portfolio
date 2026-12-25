import deCommon from "@/messages/de/common.json";
import dePortfolio from "@/messages/de/portfolio.json";
import deSeo from "@/messages/de/seo.json";
import enCommon from "@/messages/en/common.json";
import enPortfolio from "@/messages/en/portfolio.json";
import enSeo from "@/messages/en/seo.json";
import faCommon from "@/messages/fa/common.json";
import faPortfolio from "@/messages/fa/portfolio.json";
import faSeo from "@/messages/fa/seo.json";
import { materializePortfolio } from "@/content/portfolio";
import type { AppLocale } from "@/i18n/routing";
import type {
  PortfolioContent,
  ProjectBadge,
  ProjectItem,
} from "@/types/portfolio";

/**
 * Synchronous access to the message catalogs for everything search engines
 * and assistants read: metadata, JSON-LD, the sitemap, the manifest and the
 * llms files. Nothing here is written by hand; it only selects a locale.
 */

export type SeoMessages = typeof enSeo;

const portfolios: Record<AppLocale, PortfolioContent> = {
  en: materializePortfolio(enPortfolio as PortfolioContent),
  fa: materializePortfolio(faPortfolio as PortfolioContent),
  de: materializePortfolio(dePortfolio as PortfolioContent),
};

const seoMessages: Record<AppLocale, SeoMessages> = {
  en: enSeo,
  fa: faSeo,
  de: deSeo,
};

const commonMessages: Record<AppLocale, typeof enCommon> = {
  en: enCommon,
  fa: faCommon,
  de: deCommon,
};

export function getPortfolio(locale: AppLocale): PortfolioContent {
  return portfolios[locale];
}

export function getSeoMessages(locale: AppLocale): SeoMessages {
  return seoMessages[locale];
}

/** Visible label of a project's disclosure badge or free-text status. */
export function getProjectStatusLabel(
  locale: AppLocale,
  project: Pick<ProjectItem, "badge" | "status">,
): string | undefined {
  if (project.badge) return getBadgeLabel(locale, project.badge);
  return project.status;
}

export function getBadgeLabel(locale: AppLocale, badge: ProjectBadge): string {
  return commonMessages[locale].Employer.badges[badge];
}

/** Section labels the site already shows, reused as link text in the llms files. */
export function getSectionLabels(locale: AppLocale) {
  const { Employer, Routes } = commonMessages[locale];
  return {
    work: Employer.work,
    experience: Employer.experience,
    skills: Employer.skills,
    about: Employer.about,
    contact: Employer.contact,
    education: Employer.education,
    languages: Employer.languages,
    impact: Employer.impact,
    technologies: Employer.technologies,
    skipMain: Routes.skipMain,
  };
}

/** Fills `{name}` placeholders in a catalog string. */
export function fillTemplate(
  template: string,
  values: Record<string, string>,
): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.hasOwn(values, key) ? values[key] : match,
  );
}

/** Removes the `**bold**` markers that `EmphasizedText` renders on the site. */
export function plainText(text: string): string {
  return text.replaceAll("**", "");
}
