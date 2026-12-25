import type { ReactNode } from "react";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import styles from "./project-badge.module.css";

/**
 * The badge vocabulary of the design system (brief 1.2):
 * - `tech`: a technology name, neutral outline;
 * - `status`: a disclosure level (Confidential, Internal platform,
 *   Pre-release, MVP), neutral surface fill, optional leading icon;
 * - `signal`: the single thing that matters in a card or section.
 */
export type ProjectBadgeKind = "tech" | "status" | "signal";

/*
 * The one place that maps a kind to the props of `Badge`. Every badge under
 * `src/components/projects` renders through this component, so when `Badge`
 * gains the variants "tech", "status" and "signal", this map becomes
 * `{ tech: "tech", status: "status", signal: "signal" }` and the module CSS
 * next to it can be deleted.
 */
const badgeProps: Record<
  ProjectBadgeKind,
  { variant: BadgeProps["variant"]; className: string }
> = {
  tech: { variant: "outline", className: styles.tech },
  status: { variant: "surface", className: styles.status },
  signal: { variant: "outline", className: styles.signal },
};

type ProjectBadgeProps = {
  kind: ProjectBadgeKind;
  children: ReactNode;
  className?: string;
};

export function ProjectBadge({ kind, children, className }: ProjectBadgeProps) {
  const { variant, className: kindClassName } = badgeProps[kind];
  return (
    <Badge variant={variant} className={cn(kindClassName, className)}>
      {children}
    </Badge>
  );
}
