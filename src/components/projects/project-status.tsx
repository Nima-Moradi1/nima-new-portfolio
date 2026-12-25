import { Lock } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import type { ProjectItem } from "@/types/portfolio";
import styles from "./project-status.module.css";

type ProjectStatusProps = {
  project: Pick<ProjectItem, "badge" | "status" | "statusNote">;
  /** Case studies show the explanatory note; cards show the chip only. */
  showNote?: boolean;
};

/**
 * Disclosure level of a project as a neutral chip: Confidential (with a lock),
 * Internal platform, Pre-release, or the free-text status of an MVP. It states
 * a fact about the project and is never styled as a warning.
 */
export function ProjectStatus({
  project,
  showNote = false,
}: ProjectStatusProps) {
  const t = useTranslations("Employer");
  const label = project.badge ? t(`badges.${project.badge}`) : project.status;
  if (!label) return null;

  return (
    <div className={styles.root} data-badge={project.badge ?? "status"}>
      <Badge variant="surface" className={styles.chip}>
        {project.badge === "confidential" ? <Lock aria-hidden="true" /> : null}
        {label}
      </Badge>
      {showNote && project.statusNote ? (
        <p className={styles.note}>{project.statusNote}</p>
      ) : null}
    </div>
  );
}
