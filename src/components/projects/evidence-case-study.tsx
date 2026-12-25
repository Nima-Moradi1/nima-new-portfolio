import Image from "next/image";
import { getMessages, getTranslations } from "next-intl/server";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { Badge } from "@/components/ui/badge";
import { EmphasizedText } from "@/components/ui/emphasized-text";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { findCaseStudy, type ProjectSlug } from "@/content/project-evidence";
import { materializePortfolio } from "@/content/portfolio";
import type { PortfolioContent } from "@/types/portfolio";
import { ProjectLinks } from "./project-links";
import { ProjectStatus } from "./project-status";
import styles from "./evidence-case-study.module.css";

export async function EvidenceCaseStudy({
  slug,
  locale,
}: {
  slug: ProjectSlug;
  locale: AppLocale;
}) {
  const [messages, t, routes] = await Promise.all([
    getMessages({ locale }),
    getTranslations("Employer"),
    getTranslations("Routes"),
  ]);
  const portfolio = materializePortfolio(
    messages.Portfolio as PortfolioContent,
  );
  const project = findCaseStudy(portfolio.projects, slug);
  const { caseStudy } = project;
  const gallery = caseStudy.gallery ?? [];

  return (
    <>
      <a href="#case-study-main" className="skip-link">
        {routes("skipMain")}
      </a>
      <SiteHeader />
      <main className={styles.root} id="case-study-main" tabIndex={-1}>
        <article className={styles.shell}>
          <Link className={styles.back} href="/#work">
            {t("back")}
          </Link>
          <header>
            <p className={styles.kind}>{project.category}</p>
            <h1 className={styles.title}>{caseStudy.title}</h1>
            <p className={styles.intro}>{project.summary}</p>
            {project.role ? (
              <p className={styles.meta}>
                {project.role}
                {project.period ? (
                  <>
                    {" · "}
                    <bdi className="whitespace-nowrap">{project.period}</bdi>
                  </>
                ) : null}
              </p>
            ) : null}
            <ProjectStatus project={project} showNote />
            <ProjectLinks
              project={project}
              className={styles.links}
              linkClassName={styles.link}
            />
          </header>
          <figure className={styles.figure}>
            <Image
              src={project.image}
              alt={project.imageAlt}
              width={project.imageWidth}
              height={project.imageHeight}
              sizes="(max-width: 768px) 90vw, 1100px"
              className={styles.image}
              loading="eager"
              fetchPriority="high"
            />
            <figcaption>{caseStudy.caption}</figcaption>
          </figure>
          <div className={styles.prose}>
            {project.impact.length > 0 ? (
              <section aria-labelledby="impact-title">
                <h2 id="impact-title">{t("impact")}</h2>
                <ul className={styles.list}>
                  {project.impact.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            ) : null}
            {caseStudy.sections.map((section) => (
              <section key={section.title}>
                <h2>{section.title}</h2>
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph}>
                    <EmphasizedText text={paragraph} />
                  </p>
                ))}
              </section>
            ))}
            <section aria-labelledby="technologies-title">
              <h2 id="technologies-title">{t("technologies")}</h2>
              <ul className={styles.tags}>
                {project.technologies.map((technology) => (
                  <li key={technology}>
                    <Badge variant="outline">
                      <bdi dir="ltr" translate="no">
                        {technology}
                      </bdi>
                    </Badge>
                  </li>
                ))}
              </ul>
            </section>
          </div>
          {gallery.length > 0 ? (
            <section className={styles.gallery} aria-labelledby="gallery-title">
              <h2 id="gallery-title">{t("gallery")}</h2>
              {gallery.map((image) => (
                <figure className={styles.figure} key={image.src}>
                  <Image
                    src={image.src}
                    alt={image.alt}
                    width={image.width}
                    height={image.height}
                    sizes="(max-width: 768px) 90vw, 1100px"
                    className={styles.image}
                  />
                  {image.caption ? (
                    <figcaption>{image.caption}</figcaption>
                  ) : null}
                </figure>
              ))}
            </section>
          ) : null}
          <Link className={styles.back} href="/#contact">
            {t("contact")}
          </Link>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
