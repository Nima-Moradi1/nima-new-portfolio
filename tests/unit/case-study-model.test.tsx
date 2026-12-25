import { describe, expect, it } from "vitest";
import {
  buildCaseStudyModel,
  periodParts,
  periodSeparator,
  projectNeighbours,
  sectionAnchors,
  toDateTime,
  withholdsScreenshots,
} from "@/components/projects/case-study-model";
import {
  findCaseStudy,
  projectPath,
  projectSlugs,
} from "@/content/project-evidence";
import type { AppLocale } from "@/i18n/routing";
import type { PortfolioContent } from "@/types/portfolio";
import { testMessages } from "../helpers/render-with-intl";

const locales = ["en", "fa", "de"] as const satisfies readonly AppLocale[];

function projectsOf(locale: AppLocale) {
  return (testMessages[locale].Portfolio as PortfolioContent).projects;
}

describe("case-study dates", () => {
  it("turns an English month and year into a machine-readable date", () => {
    expect(toDateTime("Dec 2026")).toBe("2026-12");
    expect(toDateTime("August 2025")).toBe("2025-08");
    expect(toDateTime("Sept. 2024")).toBe("2024-09");
    expect(toDateTime("2025")).toBe("2025");
  });

  it("gives an open end and unreadable text no date at all", () => {
    expect(toDateTime("Present")).toBeUndefined();
    expect(toDateTime("Foo 2025")).toBeUndefined();
    expect(toDateTime("")).toBeUndefined();
  });

  it("pairs a localized range with the dates of the English range", () => {
    expect(
      periodParts("دسامبر ۲۰۲۶ – اکنون", "Dec 2026 – Present"),
    ).toEqual([
      { label: "دسامبر ۲۰۲۶", dateTime: "2026-12" },
      { label: "اکنون", dateTime: undefined },
    ]);
    expect(periodParts("Aug 2025 - Apr 2026", "Aug 2025 - Apr 2026")).toEqual([
      { label: "Aug 2025", dateTime: "2025-08" },
      { label: "Apr 2026", dateTime: "2026-04" },
    ]);
    expect(periodParts("Dez. 2026", "Dec 2026")).toEqual([
      { label: "Dez. 2026", dateTime: "2026-12" },
    ]);
  });

  it("keeps the text and drops the dates when a translation splits differently", () => {
    expect(periodParts("seit 2025", "2025 – Present")).toEqual([
      { label: "seit 2025" },
    ]);
    expect(periodParts(undefined, "2025")).toEqual([]);
  });

  it("repeats the separator the catalog used", () => {
    expect(periodSeparator("2025 – Present")).toBe(" – ");
    expect(periodSeparator("2025 - Present")).toBe(" - ");
  });

  it.each(locales)("dates every period of the %s catalog", (locale) => {
    const english = projectsOf("en");
    for (const slug of projectSlugs) {
      const project = findCaseStudy(projectsOf(locale), slug);
      const model = buildCaseStudyModel(
        slug,
        project,
        findCaseStudy(english, slug),
        projectsOf(locale),
      );
      if (!project.period) {
        expect(model.period, slug).toEqual([]);
        continue;
      }
      // The start of every period is a real date; only the end may be open.
      expect(model.period[0].dateTime, `${locale} ${slug}`).toMatch(
        /^\d{4}(-\d{2})?$/,
      );
      expect(
        model.period.map((part) => part.label).join(model.periodSeparator),
      ).toBe(project.period);
    }
  });
});

describe("case-study anchors", () => {
  it("derives readable, unique anchors and never shadows a template id", () => {
    expect(
      sectionAnchors([
        "Product context",
        "Impact",
        "Product context",
        "نمای کلی",
        "What comes next?",
      ]),
    ).toEqual([
      "product-context",
      "impact-2",
      "product-context-2",
      "section-4",
      "what-comes-next",
    ]);
  });

  it.each(locales)("uses the English anchors in the %s catalog", (locale) => {
    const english = projectsOf("en");
    for (const slug of projectSlugs) {
      const reference = buildCaseStudyModel(
        slug,
        findCaseStudy(english, slug),
        findCaseStudy(english, slug),
        english,
      );
      const model = buildCaseStudyModel(
        slug,
        findCaseStudy(projectsOf(locale), slug),
        findCaseStudy(english, slug),
        projectsOf(locale),
      );
      const anchors = model.sections.map((section) => section.id);
      expect(anchors, slug).toEqual(
        reference.sections.map((section) => section.id),
      );
      expect(new Set(anchors).size, slug).toBe(anchors.length);
      for (const anchor of anchors) expect(anchor).toMatch(/^[a-z0-9-]+$/);
    }
  });
});

describe("case-study neighbours", () => {
  it("walks the case studies in display order and wraps at both ends", () => {
    const projects = projectsOf("en");
    const first = projectSlugs[0];
    const last = projectSlugs[projectSlugs.length - 1];

    expect(projectNeighbours(projects, first).previous?.href).toBe(
      projectPath(last),
    );
    expect(projectNeighbours(projects, first).next?.href).toBe(
      projectPath(projectSlugs[1]),
    );
    expect(projectNeighbours(projects, last).next?.href).toBe(
      projectPath(first),
    );
    for (const slug of projectSlugs) {
      const { previous, next } = projectNeighbours(projects, slug);
      expect(previous?.title, slug).toBeTruthy();
      expect(next?.title, slug).toBeTruthy();
      expect(previous?.href).not.toBe(projectPath(slug));
      expect(next?.href).not.toBe(projectPath(slug));
    }
  });
});

describe("withheld screenshots", () => {
  it("applies to confidential, internal and pre-release work only", () => {
    expect(withholdsScreenshots({ badge: "confidential" })).toBe(true);
    expect(withholdsScreenshots({ badge: "internal" })).toBe(true);
    expect(withholdsScreenshots({ badge: "pre-release" })).toBe(true);
    expect(withholdsScreenshots({})).toBe(false);
  });
});
