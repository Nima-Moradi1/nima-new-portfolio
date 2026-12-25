import {
  projectPath,
  projectSlugs,
  type CaseStudyProject,
  type ProjectSlug,
} from "@/content/project-evidence";
import type { ProjectBadge, ProjectItem } from "@/types/portfolio";

/**
 * Everything the case-study template derives from the catalogs before it
 * renders: machine-readable dates, stable anchors and the neighbouring
 * projects. Kept free of JSX so it is unit-tested on its own.
 */

const MONTHS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
] as const;

/** A spaced hyphen or en dash between the two ends of a date range. */
const RANGE_SEPARATOR = /\s+[-\u2013]\s+/;

export type PeriodPart = {
  label: string;
  /** `YYYY` or `YYYY-MM`; absent for an open end such as "Present". */
  dateTime?: string;
};

/** "Dec 2026" becomes "2026-12", "2025" stays "2025", anything else is undefined. */
export function toDateTime(value: string): string | undefined {
  const match = /^(?:([A-Za-z]{3})[A-Za-z]*\.?\s+)?(\d{4})$/.exec(value.trim());
  if (!match) return undefined;
  const [, month, year] = match;
  if (!month) return year;
  const index = MONTHS.indexOf(
    month.toLowerCase() as (typeof MONTHS)[number],
  );
  return index < 0 ? undefined : `${year}-${String(index + 1).padStart(2, "0")}`;
}

/**
 * Pairs the visible, localized period with machine-readable dates. Month names
 * differ per locale, so the dates always come from the English period of the
 * same project and the labels from the locale being rendered.
 */
export function periodParts(
  label: string | undefined,
  englishLabel: string | undefined,
): PeriodPart[] {
  if (!label) return [];
  const labels = label.split(RANGE_SEPARATOR);
  const dates = (englishLabel ?? "").split(RANGE_SEPARATOR).map(toDateTime);
  // A translation that splits differently keeps its text and loses only the
  // machine-readable dates.
  if (labels.length !== dates.length) return [{ label }];
  return labels.map((part, index) => ({
    label: part,
    dateTime: dates[index],
  }));
}

/** The separator the catalog used, so the rendered range reads as authored. */
export function periodSeparator(label: string): string {
  return RANGE_SEPARATOR.exec(label)?.[0] ?? " - ";
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** The ids the template itself puts on the page. */
export const CASE_STUDY_ANCHORS = {
  main: "case-study-main",
  top: "top",
  facts: "project-facts",
  impact: "impact",
  gallery: "gallery",
  contents: "on-this-page",
} as const;

/** A section anchor never collides with an id of the template. */
const RESERVED_ANCHORS: readonly string[] = Object.values(CASE_STUDY_ANCHORS);

/**
 * One anchor per section, derived from the English titles so a link such as
 * `/fa/projects/hesabo#product-context` works in every locale.
 */
export function sectionAnchors(englishTitles: readonly string[]): string[] {
  const used = new Set(RESERVED_ANCHORS);
  return englishTitles.map((title, index) => {
    const base = slugify(title) || `section-${index + 1}`;
    let anchor = base;
    for (let suffix = 2; used.has(anchor); suffix += 1) {
      anchor = `${base}-${suffix}`;
    }
    used.add(anchor);
    return anchor;
  });
}

export type ProjectNeighbour = Pick<ProjectItem, "id" | "title"> & {
  href: string;
};

function neighbourAt(
  projects: readonly ProjectItem[],
  slug: ProjectSlug,
): ProjectNeighbour | undefined {
  const href = projectPath(slug);
  const project = projects.find((item) => item.href === href);
  return project ? { id: project.id, title: project.title, href } : undefined;
}

/** Previous and next case study in display order, wrapping at both ends. */
export function projectNeighbours(
  projects: readonly ProjectItem[],
  slug: ProjectSlug,
): { previous?: ProjectNeighbour; next?: ProjectNeighbour } {
  const index = projectSlugs.indexOf(slug);
  const count = projectSlugs.length;
  if (index < 0 || count < 2) return {};
  return {
    previous: neighbourAt(projects, projectSlugs[(index - 1 + count) % count]),
    next: neighbourAt(projects, projectSlugs[(index + 1) % count]),
  };
}

/** Badges whose projects publish a diagram in place of product screenshots. */
const WITHHELD_BADGES: readonly ProjectBadge[] = [
  "confidential",
  "internal",
  "pre-release",
];

export function withholdsScreenshots(
  project: Pick<ProjectItem, "badge">,
): project is { badge: ProjectBadge } {
  return project.badge !== undefined && WITHHELD_BADGES.includes(project.badge);
}

export type CaseStudySection = {
  id: string;
  title: string;
  paragraphs: string[];
};

export type CaseStudyModel = {
  project: CaseStudyProject;
  period: PeriodPart[];
  periodSeparator: string;
  sections: CaseStudySection[];
  previous?: ProjectNeighbour;
  next?: ProjectNeighbour;
};

/**
 * @param project the project in the locale being rendered
 * @param english the same project in the English catalog (dates and anchors)
 * @param projects every project of the rendered locale (neighbour titles)
 */
export function buildCaseStudyModel(
  slug: ProjectSlug,
  project: CaseStudyProject,
  english: CaseStudyProject,
  projects: readonly ProjectItem[],
): CaseStudyModel {
  const englishTitles = project.caseStudy.sections.map(
    (section, index) =>
      english.caseStudy.sections[index]?.title ?? section.title,
  );
  const anchors = sectionAnchors(englishTitles);
  return {
    project,
    period: periodParts(project.period, english.period),
    periodSeparator: project.period ? periodSeparator(project.period) : "",
    sections: project.caseStudy.sections.map((section, index) => ({
      id: anchors[index],
      title: section.title,
      paragraphs: section.paragraphs,
    })),
    ...projectNeighbours(projects, slug),
  };
}
