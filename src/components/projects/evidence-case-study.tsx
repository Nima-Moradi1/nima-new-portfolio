import { getMessages, getTranslations } from "next-intl/server";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { materializePortfolio, portfolio } from "@/content/portfolio";
import { findCaseStudy, type ProjectSlug } from "@/content/project-evidence";
import type { AppLocale } from "@/i18n/routing";
import type { PortfolioContent } from "@/types/portfolio";
import { CaseStudyArticle } from "./case-study-article";
import { buildCaseStudyModel, CASE_STUDY_ANCHORS } from "./case-study-model";
import styles from "./evidence-case-study.module.css";

/**
 * Page shell of a case study. It loads the catalog of the requested locale,
 * builds the model (dates and anchors come from the English catalog) and
 * hands it to the template.
 */
export async function EvidenceCaseStudy({
  slug,
  locale,
}: {
  slug: ProjectSlug;
  locale: AppLocale;
}) {
  const [messages, routes] = await Promise.all([
    getMessages({ locale }),
    getTranslations({ locale, namespace: "Routes" }),
  ]);
  const localized = materializePortfolio(
    messages.Portfolio as PortfolioContent,
  );
  const model = buildCaseStudyModel(
    slug,
    findCaseStudy(localized.projects, slug),
    findCaseStudy(portfolio.projects, slug),
    localized.projects,
  );

  return (
    <>
      <a href={`#${CASE_STUDY_ANCHORS.main}`} className="skip-link">
        {routes("skipMain")}
      </a>
      <SiteHeader />
      <main className={styles.root} id={CASE_STUDY_ANCHORS.main} tabIndex={-1}>
        <CaseStudyArticle model={model} />
      </main>
      <SiteFooter />
    </>
  );
}
