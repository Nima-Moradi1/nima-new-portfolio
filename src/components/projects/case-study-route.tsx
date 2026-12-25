import type { Metadata } from "next";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { EvidenceCaseStudy } from "@/components/projects/evidence-case-study";
import { JsonLd } from "@/components/seo/json-ld";
import type { ProjectSlug } from "@/content/project-evidence";
import { routing } from "@/i18n/routing";
import { caseStudyGraph } from "@/lib/seo/json-ld";
import { caseStudyMetadata } from "@/lib/seo/metadata";

type RouteProps = { params: Promise<{ locale: string }> };

/**
 * Everything a case-study route file exports. Each
 * `src/app/[locale]/projects/<slug>/page.tsx` only names its slug, so the
 * metadata, the structured data and the page can never differ between
 * projects.
 */
export function createCaseStudyRoute(slug: ProjectSlug) {
  async function generateMetadata({ params }: RouteProps): Promise<Metadata> {
    const { locale } = await params;
    if (!hasLocale(routing.locales, locale)) notFound();
    return caseStudyMetadata(slug, locale);
  }

  async function CaseStudyPage({ params }: RouteProps) {
    const { locale } = await params;
    if (!hasLocale(routing.locales, locale)) notFound();
    setRequestLocale(locale);
    return (
      <>
        <JsonLd graph={caseStudyGraph(slug, locale)} />
        <EvidenceCaseStudy slug={slug} locale={locale} />
      </>
    );
  }

  return { generateMetadata, CaseStudyPage };
}
