import type { AppLocale } from "@/i18n/routing";
import { RESUME_DOWNLOAD_NAME } from "@/content/resume";
import { site } from "@/lib/site";
import { fillTemplate, getPortfolio, getSeoMessages } from "./catalog";
import { absoluteUrl } from "./urls";

/**
 * The owner's identity as one locale states it. Every value is read from the
 * catalogs; metadata, JSON-LD, the manifest and the llms files share it.
 */
export function getSiteFacts(locale: AppLocale) {
  const { identity, socialLinks, education } = getPortfolio(locale);
  const seo = getSeoMessages(locale);
  const latinName = getPortfolio("en").identity.name;
  const persianName = getPortfolio("fa").identity.name;

  return {
    name: identity.name,
    /** The other spelling of the name: Persian on Latin pages, Latin on the Persian page. */
    alternateName: locale === "fa" ? latinName : persianName,
    latinName,
    persianName,
    role: identity.role,
    shortRole: identity.shortRole,
    availability: identity.availability,
    email: identity.email,
    siteName: seo.siteName,
    title: seo.home.title,
    description: seo.home.description,
    keywords: seo.home.keywords,
    socialLinks,
    sameAs: socialLinks.map((link) => link.href),
    education,
    resume: {
      path: identity.resumeUrl,
      url: absoluteUrl(identity.resumeUrl),
      /** Host and path without the scheme, for running text. */
      display: `${site.host}${identity.resumeUrl}`,
      title: seo.resume.title,
      downloadName: RESUME_DOWNLOAD_NAME,
    },
    portraitUrl: absoluteUrl(site.portrait.path),
  };
}

export type SiteFacts = ReturnType<typeof getSiteFacts>;

export type FaqItem = { id: string; question: string; answer: string };

/** The visible FAQ of a locale, with the contact placeholders filled in. */
export function getFaq(locale: AppLocale): { title: string; items: FaqItem[] } {
  const { faq } = getSeoMessages(locale);
  const facts = getSiteFacts(locale);
  const values = { email: facts.email, resumeUrl: facts.resume.display };
  return {
    title: faq.title,
    items: faq.items.map((item) => ({
      id: item.id,
      question: item.question,
      answer: fillTemplate(item.answer, values),
    })),
  };
}
