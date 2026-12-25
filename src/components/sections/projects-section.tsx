import Image from "next/image";
import { useTranslations } from "next-intl";
import { usePortfolio } from "@/content/use-portfolio";
import { Badge } from "@/components/ui/badge";
import { ProjectLinks } from "@/components/projects/project-links";
import { ProjectStatus } from "@/components/projects/project-status";
import type { ProjectItem } from "@/types/portfolio";
import styles from "./portfolio-layout.module.css";

function ProjectPreview({
  project,
  supporting = false,
}: {
  project: ProjectItem;
  supporting?: boolean;
}) {
  const t = useTranslations("Employer");
  return (
    <article className={supporting ? undefined : styles.project}>
      <div className={styles.media}>
        <Image
          className={styles.image}
          src={project.image}
          alt={project.imageAlt}
          width={project.imageWidth}
          height={project.imageHeight}
          sizes={
            supporting
              ? "(max-width: 768px) 90vw, 540px"
              : "(max-width: 768px) 90vw, 580px"
          }
        />
      </div>
      <div className={styles.projectCopy}>
        <div className={styles.projectMeta}>
          <p className={styles.kind}>{project.category}</p>
          <ProjectStatus project={project} />
        </div>
        <h3 className={styles.projectTitle}>{project.title}</h3>
        {project.role ? (
          <p className={styles.projectRole}>
            {project.role}
            {project.period ? (
              <>
                {" · "}
                <bdi className="whitespace-nowrap">{project.period}</bdi>
              </>
            ) : null}
          </p>
        ) : null}
        <p className={styles.body}>{project.summary}</p>
        <ul className={styles.tags} aria-label={t("technologies")}>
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
        <ProjectLinks
          project={project}
          includeCaseStudy
          className={styles.links}
          linkClassName={styles.link}
        />
      </div>
    </article>
  );
}

export function ProjectsSection() {
  const portfolio = usePortfolio();
  const t = useTranslations("Employer");
  const featured = portfolio.projects.filter((project) => project.featured);
  const supporting = portfolio.projects.filter((project) => !project.featured);
  return (
    <section className={styles.section} id="work" aria-labelledby="work-title">
      <div className={styles.shell}>
        <h2 className={styles.heading} id="work-title">
          {t("work")}
        </h2>
        <p className={styles.description}>{t("workIntro")}</p>
        <div className={styles.projects}>
          {featured.map((project) => (
            <ProjectPreview project={project} key={project.id} />
          ))}
        </div>
        <h2 className={styles.supportingTitle}>{t("supporting")}</h2>
        <div className={styles.supporting}>
          {supporting.map((project) => (
            <ProjectPreview project={project} key={project.id} supporting />
          ))}
        </div>
      </div>
    </section>
  );
}
