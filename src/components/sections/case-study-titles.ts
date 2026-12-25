import type { ProjectItem } from "@/types/portfolio";

/**
 * Case-study path to project title. Sections that point at a case study use
 * it to name the destination, and skip the link when no project owns the path.
 */
export function caseStudyTitles(
  projects: readonly ProjectItem[],
): ReadonlyMap<string, string> {
  return new Map(
    projects.flatMap((project) =>
      project.href && project.caseStudy
        ? [[project.href, project.title] as const]
        : [],
    ),
  );
}
