import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { screen, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";
import { CaseStudyArticle } from "@/components/projects/case-study-article";
import { buildCaseStudyModel } from "@/components/projects/case-study-model";
import {
  findCaseStudy,
  projectSlugs,
  type ProjectSlug,
} from "@/content/project-evidence";
import type { AppLocale } from "@/i18n/routing";
import type { PortfolioContent } from "@/types/portfolio";
import { renderWithIntl, testMessages } from "../helpers/render-with-intl";

// The locale-aware Link needs the Next.js app router, which unit tests do not
// mount. A plain anchor keeps the href and the accessible name under test.
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: ComponentProps<"a">) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const locales = ["en", "fa", "de"] as const satisfies readonly AppLocale[];
const pages = projectSlugs.flatMap((slug) =>
  locales.map((locale) => [slug, locale] as const),
);

function projectsOf(locale: AppLocale) {
  return (testMessages[locale].Portfolio as PortfolioContent).projects;
}

function renderCaseStudy(slug: ProjectSlug, locale: AppLocale = "en") {
  const project = findCaseStudy(projectsOf(locale), slug);
  const model = buildCaseStudyModel(
    slug,
    project,
    findCaseStudy(projectsOf("en"), slug),
    projectsOf(locale),
  );
  const view = renderWithIntl(<CaseStudyArticle model={model} />, { locale });
  return { ...view, project, model };
}

function externalLinks(container: HTMLElement): HTMLAnchorElement[] {
  return [...container.querySelectorAll<HTMLAnchorElement>("a[href^='http']")];
}

describe("case-study template", () => {
  it.each(pages)(
    "gives %s (%s) one h1 and a heading outline without gaps",
    (slug, locale) => {
      const { container, project } = renderCaseStudy(slug, locale);

      expect(
        screen.getByRole("heading", { level: 1 }).textContent,
      ).toBe(project.caseStudy.title);
      const levels = [
        ...container.querySelectorAll("h1, h2, h3, h4, h5, h6"),
      ].map((heading) => Number(heading.tagName.slice(1)));
      expect(levels.filter((level) => level === 1)).toHaveLength(1);
      expect(levels[0]).toBe(1);
      levels.reduce((previous, level) => {
        expect(level - previous).toBeLessThanOrEqual(1);
        return level;
      });
      // The catalog's emphasis markers never reach the page as text.
      expect(container.textContent).not.toContain("**");
    },
  );

  it.each(pages)(
    "links every entry of the section list of %s (%s) to a heading",
    (slug, locale) => {
      const { container, model } = renderCaseStudy(slug, locale);
      const labels = testMessages[locale].Pages.caseStudy;
      const contents = screen.getByRole("navigation", {
        name: labels.onThisPage,
      });
      const targets = within(contents)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href") ?? "");

      expect(contents.querySelector("ol")).not.toBeNull();
      expect(targets.length).toBeGreaterThanOrEqual(model.sections.length);
      for (const target of targets) {
        expect(target).toMatch(/^#[a-z0-9-]+$/);
        // The anchor is the whole section, so the section spy can tell which
        // one is being read; its heading is the first thing in it.
        expect(
          container.querySelector(`section[id="${target.slice(1)}"] > h2`),
          `${slug} ${target}`,
        ).not.toBeNull();
      }
      // Every link opts in to the shared section spy with its own target.
      for (const link of within(contents).getAllByRole("link")) {
        expect(link.getAttribute("href")).toBe(
          `#${link.getAttribute("data-section-link")}`,
        );
      }
      const ids = [...container.querySelectorAll("[id]")].map(({ id }) => id);
      expect(new Set(ids).size).toBe(ids.length);
    },
  );

  it("renders the breadcrumb as a named nav with an ordered list", () => {
    renderCaseStudy("hesabo");
    const labels = testMessages.en.Pages.caseStudy;
    const breadcrumb = screen.getByRole("navigation", {
      name: labels.breadcrumb,
    });
    const items = breadcrumb.querySelectorAll("ol > li");

    expect(items).toHaveLength(3);
    expect(within(breadcrumb).getByRole("link", { name: labels.home })).toHaveAttribute(
      "href",
      "/",
    );
    expect(within(breadcrumb).getByRole("link", { name: labels.work })).toHaveAttribute(
      "href",
      "/#work",
    );
    expect(items[2].querySelector("[aria-current='page']")?.textContent).toBe(
      "Hesabo",
    );
    expect(items[2].querySelector("a")).toBeNull();
  });

  it("states role, period, category and stack as a description list", () => {
    const { container, project } = renderCaseStudy("boof");
    const labels = testMessages.en.Pages.caseStudy;
    const terms = [...container.querySelectorAll("dl dt")].map(
      (term) => term.textContent,
    );

    expect(terms).toEqual([
      labels.role,
      labels.period,
      labels.category,
      testMessages.en.Employer.technologies,
    ]);
    const start = container.querySelector("dl time");
    expect(start).toHaveAttribute("datetime", "2026-12");
    expect(container.querySelector("dl bdi")?.textContent).toBe(project.period);
    expect(container.querySelectorAll("dl li")).toHaveLength(
      project.technologies.length,
    );
  });

  it("leaves out the facts a project does not have", () => {
    const { container } = renderCaseStudy("moradi-gallery");

    expect(container.querySelectorAll("dl dt")).toHaveLength(2);
    expect(container.querySelector("time")).toBeNull();
  });

  it.each(locales)(
    "puts the role and a dated period under the title in %s",
    (locale) => {
      const { container, project } = renderCaseStudy("boof", locale);
      const roleLine = container.querySelector("header h1 + p");

      expect(roleLine?.textContent).toBe(
        `${project.role} ${project.period}`,
      );
      expect(roleLine?.querySelector("time")).toHaveAttribute(
        "datetime",
        "2026-12",
      );
    },
  );

  it.each(locales)(
    "marks restricted work in %s with one neutral badge and one sentence",
    (locale) => {
      for (const [slug, badge] of [
        ["boof", "confidential"],
        ["telsi-erp", "internal"],
        ["telsi-app", "pre-release"],
      ] as const) {
        const { container, unmount } = renderCaseStudy(slug, locale);
        const status = container.querySelectorAll("[data-badge]");

        expect(status, slug).toHaveLength(1);
        expect(status[0]).toHaveAttribute("data-badge", badge);
        expect(
          within(status[0] as HTMLElement).getByText(
            testMessages[locale].Employer.badges[badge],
          ),
        ).toBeInTheDocument();
        expect(status[0].querySelectorAll("p")).toHaveLength(1);
        expect(status[0].querySelector("p")?.textContent).toBe(
          testMessages[locale].Pages.caseStudy.withheld[badge],
        );
        // A lock for confidential work only, and it is decoration.
        const icons = status[0].querySelectorAll("svg");
        expect(icons).toHaveLength(badge === "confidential" ? 1 : 0);
        for (const icon of icons) {
          expect(icon).toHaveAttribute("aria-hidden", "true");
        }
        // It states a fact: no landmark, no alert, no outbound link.
        expect(
          container.querySelector("aside, [role='alert'], [role='status']"),
        ).toBeNull();
        expect(externalLinks(container)).toHaveLength(0);
        unmount();
      }
    },
  );

  it("keeps the MVP note and shows no badge on unrestricted work", () => {
    const mvp = renderCaseStudy("3d-online-shop");
    const status = mvp.container.querySelector("[data-badge='status']");

    expect(status?.textContent).toContain(mvp.project.status);
    expect(status?.querySelector("p")?.textContent).toBe(
      mvp.project.statusNote,
    );
    mvp.unmount();

    const open = renderCaseStudy("hesabo");
    expect(open.container.querySelector("[data-badge]")).toBeNull();
  });

  it("opens public links as buttons in a new tab without an opener", () => {
    const { container, project } = renderCaseStudy("hesabo");
    const links = externalLinks(container);

    expect(links.map((link) => link.getAttribute("href"))).toEqual(
      project.links.map((link) => link.href),
    );
    for (const link of links) {
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
      expect(link.getAttribute("aria-label")).toContain("opens in a new tab");
      expect(link).toHaveAttribute("data-slot", "button");
    }
  });

  it("reserves space for every image and defers the gallery", () => {
    const { container, project } = renderCaseStudy("robook");
    const figures = container.querySelectorAll("figure");
    const gallery = project.caseStudy.gallery ?? [];

    expect(figures).toHaveLength(1 + gallery.length);
    for (const figure of figures) {
      const image = figure.querySelector("img");
      expect(image?.getAttribute("width")).toMatch(/^\d+$/);
      expect(image?.getAttribute("height")).toMatch(/^\d+$/);
      expect(image?.getAttribute("alt")).toBeTruthy();
      expect(figure.querySelector("figcaption")?.textContent).toBeTruthy();
    }
    expect(figures[0].querySelector("img")).toHaveAttribute("loading", "eager");
    for (const figure of [...figures].slice(1)) {
      expect(figure.querySelector("img")).toHaveAttribute("loading", "lazy");
    }
  });

  it("ends with the previous and the next case study", () => {
    renderCaseStudy("hesabo");
    const labels = testMessages.en.Pages.caseStudy;
    const pager = screen.getByRole("navigation", { name: labels.pager });
    const links = within(pager).getAllByRole("link");

    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/projects/moradi-gallery",
      "/projects/robook",
    ]);
    expect(links[0]).toHaveTextContent(labels.previous);
    expect(links[0]).toHaveAttribute("rel", "prev");
    expect(links[1]).toHaveTextContent(labels.next);
    expect(links[1]).toHaveAttribute("rel", "next");
  });
});

describe("inner-page styles", () => {
  const root = resolve(__dirname, "../..");
  const sources = [
    "src/components/projects/evidence-case-study.module.css",
    "src/components/projects/project-status.module.css",
    "src/components/ui/resume-dialog.module.css",
    "src/app/route-state.class-names.ts",
  ];

  it.each(sources)("%s takes every colour from a token", (file) => {
    const source = readFileSync(resolve(root, file), "utf8").replace(
      /\/\*[\s\S]*?\*\//g,
      "",
    );

    expect(source).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(source).not.toMatch(/\b(?:rgb|rgba|hsl|hsla|oklch|oklab)\(/i);
    expect(source).not.toMatch(/--(?:warning|violet|coral)\b/);
  });

  it.each(sources.filter((file) => file.endsWith(".css")))(
    "%s uses logical properties only",
    (file) => {
      const source = readFileSync(resolve(root, file), "utf8").replace(
        /\/\*[\s\S]*?\*\//g,
        "",
      );

      expect(source).not.toMatch(
        /(?:^|[\s;{])(?:margin|padding|border)-(?:left|right)\b/,
      );
      expect(source).not.toMatch(/(?:^|[\s;{])(?:left|right)\s*:/);
      expect(source).not.toMatch(/text-align\s*:\s*(?:left|right)/);
    },
  );
});
