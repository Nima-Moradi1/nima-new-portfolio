import { Lock } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/cn";
import type { ProjectItem } from "@/types/portfolio";
import { withholdsScreenshots } from "./case-study-model";
import { ProjectBadge } from "./project-badge";
import styles from "./project-status.module.css";

type ProjectStatusProps = {
  project: Pick<ProjectItem, "badge" | "status" | "statusNote">;
  /** Case studies add one muted sentence; cards show the badge only. */
  showNote?: boolean;
  className?: string;
};

/**
 * Disclosure level of a project as ONE neutral badge: Confidential (with a
 * lock), Internal platform, Pre-release, or the free-text status of an MVP.
 * It states a fact about the project and is never styled as a warning.
 *
 * With `showNote`, confidential, internal and pre-release work says in one
 * sentence that its screenshots are withheld; an MVP keeps its own note.
 */
export function ProjectStatus({
  project,
  showNote = false,
  className,
}: ProjectStatusProps) {
  const t = useTranslations("Employer");
  const pages = useTranslations("Pages.caseStudy");
  const label = project.badge ? t(`badges.${project.badge}`) : project.status;
  if (!label) return null;

  const note = withholdsScreenshots(project)
    ? pages(`withheld.${project.badge}`)
    : project.statusNote;

  return (
    <div
      className={cn(styles.root, className)}
      data-badge={project.badge ?? "status"}
    >
      <ProjectBadge kind="status">
        {project.badge === "confidential" ? <Lock aria-hidden="true" /> : null}
        {label}
      </ProjectBadge>
      {showNote && note ? <p className={styles.note}>{note}</p> : null}
    </div>
  );
}
