import Image from "next/image";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { Fragment } from "react";
import shared from "@/components/sections/section.module.css";
import { EmphasizedText } from "@/components/ui/emphasized-text";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import { reveal } from "@/lib/reveal-props";
import {
  CASE_STUDY_ANCHORS,
  type CaseStudyModel,
  type ProjectNeighbour,
} from "./case-study-model";
import { ProjectBadge } from "./project-badge";
import { ProjectLinks } from "./project-links";
import { ProjectStatus } from "./project-status";
import styles from "./evidence-case-study.module.css";

const { top, facts, impact, gallery, contents } = CASE_STUDY_ANCHORS;

/** The period as authored, with a machine-readable date on each end. */
function Period({
  model,
}: {
  model: Pick<CaseStudyModel, "period" | "periodSeparator">;
}) {
  return (
    <bdi className={styles.period}>
      {model.period.map((part, index) => (
        <Fragment key={part.label}>
          {index > 0 ? model.periodSeparator : null}
          {part.dateTime ? (
            <time dateTime={part.dateTime}>{part.label}</time>
          ) : (
            part.label
          )}
        </Fragment>
      ))}
    </bdi>
  );
}

function PagerLink({
  project,
  direction,
  label,
  index,
}: {
  project: ProjectNeighbour;
  direction: "previous" | "next";
  label: string;
  index: number;
}) {
  const Arrow = direction === "previous" ? ArrowLeft : ArrowRight;
  return (
    <Link
      className={styles.pagerLink}
      href={project.href}
      rel={direction === "previous" ? "prev" : "next"}
      data-direction={direction}
      {...reveal(index)}
    >
      <Arrow aria-hidden="true" size={20} className={styles.pagerArrow} />
      <span className={styles.pagerCopy}>
        <span className={styles.pagerLabel}>{label}</span>
        <bdi className={styles.pagerTitle}>{project.title}</bdi>
      </span>
    </Link>
  );
}

/**
 * The one template behind every `/projects/<slug>` route: breadcrumb, title
 * block, facts, cover, impact, prose with an in-page section list, gallery
 * and the neighbouring projects. It renders what the model holds and nothing
 * else, so it has no data access of its own.
 *
 * The section list is plain anchors. Each one opts in to the shared section
 * spy (`data-section-link`, src/lib/section-spy.ts), which marks the section
 * being read; without JavaScript the links simply jump.
 */
export function CaseStudyArticle({ model }: { model: CaseStudyModel }) {
  const t = useTranslations("Employer");
  const pages = useTranslations("Pages.caseStudy");
  const { project, period, sections, previous, next } = model;
  const { caseStudy } = project;
  const galleryImages = caseStudy.gallery ?? [];
  const hasImpact = project.impact.length > 0;
  const hasPeriod = period.length > 0;

  return (
    <article className={styles.shell}>
      <div className={styles.top}>
        <header className={styles.header} id={top}>
          <nav className={styles.breadcrumb} aria-label={pages("breadcrumb")}>
            <ol>
              <li>
                <Link href="/">{pages("home")}</Link>
              </li>
              <li>
                <Link href="/#work">{pages("work")}</Link>
              </li>
              <li>
                <bdi aria-current="page">{project.title}</bdi>
              </li>
            </ol>
          </nav>
          <h1 className={styles.title}>{caseStudy.title}</h1>
          {project.role ? (
            // No separator glyph: the two parts differ in face and colour, and
            // a dot would dangle at the line end when the period wraps.
            <p className={styles.role}>
              <span>{project.role}</span>
              {hasPeriod ? (
                <>
                  {" "}
                  <Period model={model} />
                </>
              ) : null}
            </p>
          ) : null}
          <p className={styles.lead}>{project.summary}</p>
          <ProjectStatus project={project} showNote className={styles.status} />
          <ProjectLinks
            project={project}
            appearance="buttons"
            className={styles.actions}
          />
        </header>

        <section className={styles.facts} aria-labelledby={facts}>
          <h2 className="sr-only" id={facts}>
            {pages("facts")}
          </h2>
          <dl className={styles.factList}>
            {project.role ? (
              <div className={styles.fact}>
                <dt className={shared.label}>{pages("role")}</dt>
                <dd>{project.role}</dd>
              </div>
            ) : null}
            {hasPeriod ? (
              <div className={styles.fact}>
                <dt className={shared.label}>{pages("period")}</dt>
                <dd>
                  <Period model={model} />
                </dd>
              </div>
            ) : null}
            <div className={styles.fact}>
              <dt className={shared.label}>{pages("category")}</dt>
              <dd>{project.category}</dd>
            </div>
            <div className={cn(styles.fact, styles.factWide)}>
              <dt className={shared.label}>{t("technologies")}</dt>
              <dd>
                <ul className={shared.tags}>
                  {project.technologies.map((technology) => (
                    <li key={technology}>
                      <ProjectBadge kind="tech">
                        <bdi dir="ltr" translate="no">
                          {technology}
                        </bdi>
                      </ProjectBadge>
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          </dl>
        </section>
      </div>

      {/* The cover is the largest paint of the page: it never animates in. */}
      <figure className={styles.cover}>
        <Image
          src={project.image}
          alt={project.imageAlt}
          width={project.imageWidth}
          height={project.imageHeight}
          sizes="(max-width: 80rem) 92vw, 1200px"
          className={styles.image}
          loading="eager"
          fetchPriority="high"
        />
        <figcaption>{caseStudy.caption}</figcaption>
      </figure>

      {hasImpact ? (
        <section className={styles.impact} id={impact}>
          <h2>{t("impact")}</h2>
          <ul className={styles.impactList}>
            {project.impact.map((item, index) => (
              <li key={item} {...reveal(index % 2)}>
                <Check aria-hidden="true" size={18} />
                <span>
                  <EmphasizedText text={item} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className={styles.body}>
        <nav className={styles.contents} aria-labelledby={contents}>
          <p className={shared.label} id={contents}>
            {pages("onThisPage")}
          </p>
          <ol className={styles.contentsList}>
            {hasImpact ? (
              <li>
                <a href={`#${impact}`} data-section-link={impact}>
                  {t("impact")}
                </a>
              </li>
            ) : null}
            {sections.map((section) => (
              <li key={section.id}>
                <a href={`#${section.id}`} data-section-link={section.id}>
                  {section.title}
                </a>
              </li>
            ))}
            {galleryImages.length > 0 ? (
              <li>
                <a href={`#${gallery}`} data-section-link={gallery}>
                  {t("gallery")}
                </a>
              </li>
            ) : null}
          </ol>
        </nav>
        <div className={styles.prose}>
          {sections.map((section) => (
            <section key={section.id} id={section.id} {...reveal()}>
              <h2>{section.title}</h2>
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph}>
                  <EmphasizedText text={paragraph} />
                </p>
              ))}
            </section>
          ))}
        </div>
      </div>

      {galleryImages.length > 0 ? (
        <section className={styles.gallery} id={gallery}>
          <h2>{t("gallery")}</h2>
          <div className={styles.galleryGrid}>
            {galleryImages.map((image, index) => (
              <figure key={image.src} {...reveal(index % 2)}>
                <Image
                  src={image.src}
                  alt={image.alt}
                  width={image.width}
                  height={image.height}
                  sizes="(max-width: 48rem) 92vw, 600px"
                  className={styles.image}
                  loading="lazy"
                  decoding="async"
                />
                {image.caption ? (
                  <figcaption>{image.caption}</figcaption>
                ) : null}
              </figure>
            ))}
          </div>
        </section>
      ) : null}

      {previous || next ? (
        <nav className={styles.pager} aria-label={pages("pager")}>
          {previous ? (
            <PagerLink
              project={previous}
              direction="previous"
              label={pages("previous")}
              index={0}
            />
          ) : null}
          {next ? (
            <PagerLink
              project={next}
              direction="next"
              label={pages("next")}
              index={1}
            />
          ) : null}
        </nav>
      ) : null}
    </article>
  );
}
