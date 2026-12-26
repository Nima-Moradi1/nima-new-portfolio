import type { CaseStudy, ProjectItem } from "@/types/portfolio";

/**
 * Every case-study route, in display order. Each slug has one folder under
 * `src/app/[locale]/projects/` and one project in the message catalogs whose
 * `href` is `/projects/<slug>`. The sitemap is derived from this list, and
 * `tests/unit/project-routes.test.ts` pins the route folders, the catalogs and
 * the slug list in `deploy/verify.mjs` to it.
 */
export const projectSlugs = [
  "hesabo",
  "robook",
  "boof",
  "telsi-erp",
  "telsi-app",
  "zino",
  "pts-guard",
  "3d-online-shop",
  "moradi-gallery",
] as const;

export type ProjectSlug = (typeof projectSlugs)[number];

export type CaseStudyProject = ProjectItem & {
  href: string;
  caseStudy: CaseStudy;
};

export function projectPath(slug: ProjectSlug): string {
  return `/projects/${slug}`;
}

/**
 * Returns the project behind a case-study route. A slug without matching
 * content fails the build with a readable message instead of a crash on
 * `undefined` during prerendering.
 */
export function findCaseStudy(
  projects: readonly ProjectItem[],
  slug: ProjectSlug,
): CaseStudyProject {
  const project = projects.find((item) => item.href === projectPath(slug));
  if (!project?.href || !project.caseStudy) {
    throw new Error(
      `No case-study content for ${projectPath(slug)}: add a project with this href and a caseStudy to every locale's portfolio.json.`,
    );
  }
  return { ...project, href: project.href, caseStudy: project.caseStudy };
}
