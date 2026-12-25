import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";

/**
 * The badge vocabulary of the design system (DESIGN_SYSTEM.md, "Badge"):
 * - `tech`: a technology name, neutral outline;
 * - `status`: a disclosure level (Confidential, Internal platform,
 *   Pre-release, MVP), neutral surface fill, optional leading icon;
 * - `signal`: the single thing that matters in a card or section.
 */
export type ProjectBadgeKind = "tech" | "status" | "signal";

type ProjectBadgeProps = {
  kind: ProjectBadgeKind;
  children: ReactNode;
  className?: string;
};

/**
 * Every badge under `src/components/projects` renders through this
 * component, so a project page can only ever show one of the three meanings
 * and never a variant of its own.
 */
export function ProjectBadge({ kind, children, className }: ProjectBadgeProps) {
  return (
    <Badge variant={kind} className={className}>
      {children}
    </Badge>
  );
}
