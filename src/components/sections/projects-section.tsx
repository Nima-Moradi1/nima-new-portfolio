import Image from "next/image";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { ProjectStatus } from "@/components/projects/project-status";
import { Badge } from "@/components/ui/badge";
import { usePortfolio } from "@/content/use-portfolio";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import { reveal } from "@/lib/reveal-props";
import type { ProjectItem } from "@/types/portfolio";
import styles from "./projects-section.module.css";
import shared from "./section.module.css";

/** A card never lists more technologies than this; the case study has all. */
const MAX_CARD_TECHNOLOGIES = 5;
const MAX_ROW_TECHNOLOGIES = 3;

/**
 * - feature: the lead project, full width, cover beside the copy;
 * - card:    cover above the copy, in the asymmetric grid;
 * - wide:    a full-width card, copy first; two of them close the grid;
 * - row:     a compact row for the projects outside the featured set.
 */
type CardLayout = "feature" | "card" | "wide" | "row";

/** Column spans of the featured grid after the lead project (12 columns). */
const GRID_LAYOUTS: ReadonlyArray<{ layout: CardLayout; span: number }> = [
  { layout: "card", span: 7 },
  { layout: "card", span: 5 },
  { layout: "card", span: 5 },
  { layout: "card", span: 7 },
  { layout: "wide", span: 12 },
  { layout: "wide", span: 12 },
];

type ProjectCardProps = {
  project: ProjectItem;
  layout: CardLayout;
  span?: number;
  revealIndex?: number;
};

/**
 * One project. The card itself is not a link: the title is the ONE link to
 * the case study, with a hit area stretched over the card, so the heading
 * keeps the project name as its accessible name. A project with a public
 * site also shows that single external link.
 */
function ProjectCard({
  project,
  layout,
  span,
  revealIndex = 0,
}: ProjectCardProps) {
  const t = useTranslations("Employer");
  const a11y = useTranslations("A11y");
  const site = project.links[0];
  const technologies = project.technologies.slice(
    0,
    layout === "row" ? MAX_ROW_TECHNOLOGIES : MAX_CARD_TECHNOLOGIES,
  );

  return (
    <article
      className={styles.card}
      data-layout={layout}
      data-span={span}
      {...reveal(revealIndex)}
    >
      <div className={styles.media}>
        <Image
          className={styles.image}
          src={project.image}
          alt={project.imageAlt}
          width={project.imageWidth}
          height={project.imageHeight}
        />
      </div>
      <div className={styles.copy}>
        <div className={styles.meta}>
          <p className={shared.label}>{project.category}</p>
          <ProjectStatus project={project} />
        </div>
        <h3 className={styles.title}>
          {project.href ? (
            <Link
              className={styles.titleLink}
              href={project.href}
              aria-describedby={`${project.id}-case-study`}
            >
              {project.title}
            </Link>
          ) : (
            project.title
          )}
        </h3>
        {project.role ? (
          <p className={styles.role}>
            {project.role}
            {project.period ? (
              <>
                {" · "}
                <bdi className={styles.period}>{project.period}</bdi>
              </>
            ) : null}
          </p>
        ) : null}
        <p className={shared.copy}>{project.summary}</p>
        <ul className={shared.tags} aria-label={t("technologies")}>
          {technologies.map((technology) => (
            <li key={technology}>
              <Badge variant="tech">
                <bdi dir="ltr" translate="no">
                  {technology}
                </bdi>
              </Badge>
            </li>
          ))}
        </ul>
        <div className={styles.foot}>
          {project.href ? (
            // The title link carries this action and reads this label as its
            // description; on its own the label is hidden from the tree.
            <span
              className={styles.cta}
              id={`${project.id}-case-study`}
              aria-hidden="true"
            >
              {t("caseStudy")}
              <ArrowRight />
            </span>
          ) : null}
          {site ? (
            <a
              className={cn("text-link", styles.site)}
              href={site.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${site.label}: ${project.title} (${a11y("externalSuffix")})`}
            >
              {site.label}
              <ArrowUpRight aria-hidden="true" />
            </a>
          ) : null}
        </div>
      </div>
    </article>
  );
}

/**
 * Selected work: the lead project as one full-width feature, the other
 * featured projects in an asymmetric grid, the rest as compact rows.
 */
export function ProjectsSection() {
  const { projects } = usePortfolio();
  const t = useTranslations("Employer");
  const [lead, ...featured] = projects.filter((project) => project.featured);
  const supporting = projects.filter((project) => !project.featured);

  return (
    <section className={shared.section} id="work" aria-labelledby="work-title">
      <div className={shared.shell}>
        <div className={shared.head} {...reveal()}>
          <h2 className={shared.heading} id="work-title">
            {t("work")}
          </h2>
          <p className={shared.lede}>{t("workIntro")}</p>
        </div>
        <div className={styles.grid}>
          {lead ? <ProjectCard project={lead} layout="feature" /> : null}
          {featured.map((project, index) => {
            const placement = GRID_LAYOUTS[index % GRID_LAYOUTS.length];
            return (
              <ProjectCard
                project={project}
                key={project.id}
                layout={placement.layout}
                span={placement.span}
                revealIndex={index % 2}
              />
            );
          })}
        </div>
        {supporting.length > 0 ? (
          <>
            <h2 className={styles.moreTitle} {...reveal()}>
              {t("supporting")}
            </h2>
            <div className={styles.rows}>
              {supporting.map((project) => (
                <ProjectCard project={project} key={project.id} layout="row" />
              ))}
            </div>
          </>
        ) : null}
      </div>
    </section>
  );
}
