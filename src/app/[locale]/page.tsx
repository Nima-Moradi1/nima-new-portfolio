import { AiEngineeringSection } from "@/components/sections/ai-engineering-section";
import { CapabilitiesSection } from "@/components/sections/capabilities-section";
import { ExperienceSection } from "@/components/sections/experience-section";
import { HeroSection } from "@/components/sections/hero-section";
import { ProjectsSection } from "@/components/sections/projects-section";
import { ProofStrip } from "@/components/sections/proof-strip";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { AboutSection } from "@/components/sections/about-section";
import { ContactSection } from "@/components/sections/contact-section";
import { FaqSection } from "@/components/sections/faq-section";
import { JsonLd } from "@/components/seo/json-ld";
import { homeGraph } from "@/lib/seo/json-ld";
import { HashScrollManager } from "@/components/navigation/hash-scroll-manager";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "Routes" });

  return (
    <>
      <JsonLd graph={homeGraph(locale)} />
      <HashScrollManager />
      <a className="skip-link" href="#main-content">
        {t("skipMain")}
      </a>
      <SiteHeader />
      <main id="main-content" tabIndex={-1}>
        <HeroSection />
        <ProofStrip />
        <ExperienceSection />
        <CapabilitiesSection />
        <AiEngineeringSection />
        <ProjectsSection />
        <AboutSection />
        <FaqSection />
        <ContactSection />
      </main>
      <SiteFooter />
    </>
  );
}
